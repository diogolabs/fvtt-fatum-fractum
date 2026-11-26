import { FATUM_CONFIG } from "../config.mjs";
import { FatumEngine } from "../helpers/fatum-engine.mjs";

export class FatumActor extends Actor {
  /**
   * Popula as 12 Especializações básicas do SRD (em nível 0 - Ignorante) caso o personagem ainda não as possua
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
          defaultAttribute: spec.defaultAttribute,
          rank: 0,
          specialistFocus: spec.specialistExamples[0] ?? "",
          masterFocus: spec.masterExamples[0] ?? "",
          description: `<p><strong>Exemplos de Especialista (+2):</strong> ${spec.specialistExamples.join(" • ")}</p><p><strong>Exemplos de Mestre (+3):</strong> ${spec.masterExamples.join(" • ")}</p>`
        }
      });
    }

    if (toCreate.length > 0) {
      await this.createEmbeddedDocuments("Item", toCreate);
      ui.notifications.info(`${toCreate.length} Especializações do SRD adicionadas à ficha de ${this.name}.`);
    }
  }

  /**
   * Passo 5 da Criação: Sorteia 3 Arcanos Maiores dentre os 22 do Tarô para o jogador escolher 1 como sua Epifania
   */
  async drawThreeTarotEpiphanies() {
    const pool = [...FATUM_CONFIG.epiphanies];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const three = pool.slice(0, 3);
    await this.update({
      "system.epiphany.drawnChoices": three.map((e) => e.key)
    });

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `
        <div class="fatum-chat-card fatum-chat-tarot">
          <div class="fatum-chat-header">
            <span>🔮</span>
            <strong>SORTEIO DA EPIFANIA (3 ARCANOS MAIORES)</strong>
          </div>
          <div class="fatum-chat-body">
            <p>O Véu se partiu diante de <strong>${this.name}</strong> e projetou 3 Arquétipos na mesa. Escolha 1 na sua ficha:</p>
            <ul>
              ${three.map((e) => `<li><strong>${e.name}</strong> — <em>Passivo:</em> ${e.passive} | <em>Ativo:</em> ${e.active}</li>`).join("")}
            </ul>
          </div>
        </div>`
    });
    return three;
  }

  /**
   * Define o Arcano Maior da Epifania a partir da chave
   */
  async selectEpiphany(arcanaKey) {
    const cfg = FATUM_CONFIG.epiphanies.find((e) => e.key === arcanaKey);
    if (!cfg) return;
    await this.update({
      "system.epiphany.arcanaKey": cfg.key,
      "system.epiphany.arcanaName": cfg.name,
      "system.epiphany.passiveGift": cfg.passive,
      "system.epiphany.activeGift": cfg.active,
      "system.epiphany.inversionState": "none"
    });
  }

  /**
   * Seção 8 e Seção 5: Ativa o Dom Ativo da Epifania
   * - 1ª vez na cena: Custa 1 Ficha do Saco do Livre-Arbítrio para a Banca.
   * - Abuso (2ª vez ou mais na mesma cena): Puxa 1 Ficha às cegas direto para a ficha como ESTIGMA!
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
      // Abuso da Epifania (2ª+ vez na mesma cena): vira Estigma direto na ficha!
      const drawn = await FatumEngine.drawBlindChipsFromBag(1);
      const stigmaColor = drawn?.[0] ?? (Math.random() < 0.5 ? "black" : "red");
      const field = stigmaColor === "black" ? "system.stigmas.black" : "system.stigmas.red";
      const currentVal = Number(this.system.stigmas[stigmaColor]) || 0;
      await this.update({ [field]: Math.min(10, currentVal + 1) });
      costNote = `⚠️ ABUSO DA EPIFANIA (${usedCount + 1}ª vez na cena)! A ficha puxada (${stigmaColor === "black" ? "⚫ Preta — Ordem" : "🔴 Vermelha — Entropia"}) cravou-se diretamente na alma de ${this.name} como um ESTIGMA!`;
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
            <p><strong>${this.name}</strong> rasga o Véu e invoca o Dom Ativo de sua Epifania:</p>
            <blockquote class="fatum-wish-quote">${ep.activeGift}</blockquote>
            <p class="fatum-cost-note">${costNote}</p>
          </div>
        </div>`
    });
  }

  /**
   * Expurga 1 Estigma através de um sacrifício mortal genuíno e doloroso (Seção 5)
   */
  async expurgateStigma(color = "black", sacrificeReason = "Sacrifício mortal genuíno pelo Livre-Arbítrio") {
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
            <p>Através de um sacrifício doloroso (<em>${sacrificeReason}</em>), <strong>${this.name}</strong> expurgou <strong>1 Estigma ${color === "black" ? "Preto (Ordem)" : "Vermelho (Entropia)"}</strong> de sua alma!</p>
          </div>
        </div>`
    });
  }
}
