import { SYSTEM_ID, FATUM_CONFIG } from "../config.mjs";
import { FatumEngine } from "../helpers/fatum-engine.mjs";

export class FatumActor extends Actor {
  /**
   * Popula as 12 Especializações básicas do SRD caso o personagem ainda não as possua
   */
  async seedCoreSpecializations() {
    const existingNames = new Set(
      this.items.filter((i) => i.type === "specialization").map((i) => i.name.toLowerCase())
    );
    const toCreate = [];

    for (const spec of FATUM_CONFIG.coreSpecializations) {
      if (existingNames.has(spec.name.toLowerCase())) continue;
      toCreate.push({
        name: spec.name,
        type: "specialization",
        img: "icons/sundries/gaming/playing-cards-grey.webp",
        system: {
          areaKey: spec.key,
          trained: false,
          rank: 0,
          focuses: [],
          description: `<p><strong>Especialista (+2):</strong> ${spec.specialistExamples.join(" • ")}</p><p><strong>Mestre (+3):</strong> ${spec.masterExamples.join(" • ")}</p>`
        }
      });
    }

    if (toCreate.length > 0) {
      await this.createEmbeddedDocuments("Item", toCreate);
      ui.notifications.info(`${toCreate.length} Especializações carregadas em ${this.name}.`);
    }
  }

  /**
   * Sorteia 3 Arcanos Maiores diretamente do Baralho de Tarô (22 cartas) do mundo,
   * impedindo cartas já vinculadas a outros jogadores.
   */
  async drawThreeTarotEpiphanies() {
    let { tarotDeck, tarotTakenPile } = FatumEngine.getZones();
    if (!tarotDeck || !tarotTakenPile) {
      const setup = await FatumEngine.bootstrapWorldZones({ notify: false });
      tarotDeck = setup.tarotDeck;
      tarotTakenPile = setup.tarotTakenPile;
    }

    // Se este personagem já possuía uma carta retirada na pilha de vinculados, devolve-a ao baralho antes de novo sorteio
    const prevKey = this.system.epiphany?.arcanaKey;
    if (prevKey && tarotTakenPile && tarotDeck) {
      const prevCard = tarotTakenPile.cards.find(
        (c) => c.getFlag(SYSTEM_ID, "state.arcanaKey") === prevKey
      );
      if (prevCard) {
        await tarotTakenPile.pass(tarotDeck, [prevCard.id], { chatNotification: false });
      }
    }

    await tarotDeck.shuffle({ chatNotification: false });

    // Filtra também quaisquer chaves já usadas por outros Arcanos do mundo
    const takenByOthers = new Set(
      game.actors
        .filter((a) => a.type === "arcano" && a.id !== this.id && a.system?.epiphany?.arcanaKey)
        .map((a) => a.system.epiphany.arcanaKey)
    );

    const availableCards = [...tarotDeck.availableCards].filter((c) => {
      const k = c.getFlag(SYSTEM_ID, "state.arcanaKey");
      return k && !takenByOthers.has(k);
    });

    if (availableCards.length === 0) {
      ui.notifications.warn("Não há Arcanos Maiores disponíveis no Baralho de Tarô!");
      return [];
    }

    const drawnDocs = availableCards.slice(0, 3);
    const threeKeys = drawnDocs.map((c) => c.getFlag(SYSTEM_ID, "state.arcanaKey"));
    const threeConfigs = threeKeys
      .map((k) => FATUM_CONFIG.epiphanies.find((e) => e.key === k))
      .filter(Boolean);

    await this.update({
      "system.epiphany.drawnChoices": threeKeys
    });

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `
        <div class="fatum-chat-card fatum-chat-tarot">
          <div class="fatum-chat-header">
            <span>🔮</span>
            <strong>SORTEIO DE EPIFANIA (${tarotDeck.availableCards.length} no Baralho de Tarô)</strong>
          </div>
          <div class="fatum-chat-body">
            <p><strong>${this.name}</strong> sacou 3 Arcanos Maiores do Baralho de Tarô:</p>
            <ul>
              ${threeConfigs.map((e) => `<li><strong>${e.name}</strong> — <em>Passivo:</em> ${e.passive} | <em>Ativo:</em> ${e.active}</li>`).join("")}
            </ul>
          </div>
        </div>`
    });
    return threeConfigs;
  }

  /**
   * Escolhe 1 dos 3 Arcanos Maiores sorteados:
   * - Transfere a carta escolhida do Baralho de Tarô para a Pilha de Arcanos Vinculados (para que nenhum outro jogador possa tirá-la)
   * - As outras 2 opções voltam/permanecem embaralhadas no Baralho de Tarô
   * - Limpa `drawnChoices` para que as 3 opções sumam imediatamente da ficha!
   */
  async selectEpiphany(arcanaKey) {
    const cfg = FATUM_CONFIG.epiphanies.find((e) => e.key === arcanaKey);
    if (!cfg) return;

    // Verifica se outro personagem já possui este Arcano
    const otherOwner = game.actors.find(
      (a) => a.type === "arcano" && a.id !== this.id && a.system?.epiphany?.arcanaKey === arcanaKey
    );
    if (otherOwner) {
      ui.notifications.warn(`${cfg.name} já pertence a ${otherOwner.name}! Dois Arcanos não podem ter o mesmo Arcano Maior.`);
      return;
    }

    let { tarotDeck, tarotTakenPile } = FatumEngine.getZones();
    if (!tarotDeck || !tarotTakenPile) {
      const setup = await FatumEngine.bootstrapWorldZones({ notify: false });
      tarotDeck = setup.tarotDeck;
      tarotTakenPile = setup.tarotTakenPile;
    }

    if (tarotDeck && tarotTakenPile) {
      // Devolve o Arcano anterior deste personagem ao deck, se houver
      const oldKey = this.system.epiphany?.arcanaKey;
      if (oldKey && oldKey !== arcanaKey) {
        const oldCard = tarotTakenPile.cards.find(
          (c) => c.getFlag(SYSTEM_ID, "state.arcanaKey") === oldKey
        );
        if (oldCard) {
          await tarotTakenPile.pass(tarotDeck, [oldCard.id], { chatNotification: false });
        }
      }

      // Retira a carta escolhida do Baralho de Tarô e coloca em Arcanos Vinculados
      const chosenCard = tarotDeck.availableCards.find(
        (c) => c.getFlag(SYSTEM_ID, "state.arcanaKey") === arcanaKey
      );
      if (chosenCard) {
        await tarotDeck.pass(tarotTakenPile, [chosenCard.id], {
          updateData: { face: 0 },
          chatNotification: false
        });
      }
      await tarotDeck.shuffle({ chatNotification: false });
    }

    await this.update({
      "system.epiphany.arcanaKey": cfg.key,
      "system.epiphany.arcanaName": cfg.name,
      "system.epiphany.passiveGift": cfg.passive,
      "system.epiphany.activeGift": cfg.active,
      "system.epiphany.drawnChoices": [],
      "system.epiphany.inversionState": "none"
    });
  }

  /**
   * Ativa o Dom Ativo da Epifania
   */
  async activateEpiphanyGift({ freeFromShowdown = false } = {}) {
    const ep = this.system.epiphany;
    const usedCount = Number(ep.activeUsedInScene) || 0;
    let costNote = "";

    if (freeFromShowdown) {
      costNote = "Ativação Gratuita por Sintonia em Showdown Cósmico Vencido!";
    } else if (usedCount === 0) {
      const chip = await FatumEngine.spendChipFromBagToBanca({
        reason: `Dom Ativo (${ep.arcanaName})`,
        actorName: this.name
      });
      if (!chip) return;
      costNote = `Custou 1 Ficha (${chip === "black" ? "⚫ Preta" : "🔴 Vermelha"}) do Saco do Livre-Arbítrio.`;
    } else {
      const drawn = await FatumEngine.drawBlindChipsFromBag(1);
      const stigmaColor = drawn?.[0] ?? (Math.random() < 0.5 ? "black" : "red");
      const field = stigmaColor === "black" ? "system.stigmas.black" : "system.stigmas.red";
      const currentVal = Number(this.system.stigmas[stigmaColor]) || 0;
      await this.update({ [field]: Math.min(10, currentVal + 1) });
      costNote = `⚠️ ABUSO DA EPIFANIA (${usedCount + 1}ª vez na cena)! +1 Estigma (${stigmaColor === "black" ? "⚫ Preto" : "🔴 Vermelho"}) na ficha!`;
    }

    await this.update({
      "system.epiphany.activeUsedInScene": usedCount + 1
    });

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `
        <div class="fatum-chat-card fatum-chat-tarot">
          <div class="fatum-chat-header">
            <span>✨</span>
            <strong>DOM ATIVO: ${ep.arcanaName.toUpperCase()}</strong>
          </div>
          <div class="fatum-chat-body">
            <blockquote class="fatum-wish-quote">${ep.activeGift}</blockquote>
            <p class="fatum-cost-note">${costNote}</p>
          </div>
        </div>`
    });
  }

  async expurgateStigma(color = "black", sacrificeReason = "Sacrifício pelo Livre-Arbítrio") {
    const current = Number(this.system?.stigmas?.[color]) || 0;
    if (current <= 0) {
      ui.notifications.warn(`${this.name} não possui Estigmas dessa cor para expurgar.`);
      return;
    }
    await this.update({
      [`system.stigmas.${color}`]: Math.max(0, current - 1)
    });

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `
        <div class="fatum-chat-card fatum-chat-economy">
          <div class="fatum-chat-header">
            <span>🕊️</span>
            <strong>EXPURGO DE ESTIGMA</strong>
          </div>
          <div class="fatum-chat-body">
            <p><strong>${this.name}</strong> expurgou <strong>1 Estigma ${color === "black" ? "Preto" : "Vermelho"}</strong> (${sacrificeReason}).</p>
          </div>
        </div>`
    });
  }
}
