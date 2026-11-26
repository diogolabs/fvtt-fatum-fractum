import { SYSTEM_ID, FATUM_CONFIG } from "../config.mjs";
import { CardStateManager } from "../models/card-state.mjs";

const SUIT_ORDER = { clubs: 1, hearts: 2, diamonds: 3, spades: 4 };

/**
 * Motor central de Fatum Fractum:
 * - Baralho do Destino (52 cartas) + Baralho de Epifanias (22 Arcanos Maiores)
 * - Resolução de Testes (Saque = Atributo, Naipe Exato = Sucesso + Especialização, Falha Crítica pelo Naipe Oposto)
 * - Fluxo do Baralho (Sucessos vão para o Descarte; demais voltam ao FUNDO do baralho)
 * - Relógio do Apocalipse (Imposto Cósmico quando a 52ª carta é sacada)
 * - Economia do Livre-Arbítrio (Saco às cegas Pretas/Vermelhas, Carteirada, Cobrança, Resistência, Inversões)
 * - Estrela de Sete Pontas de São Tomás de Aquino (Ressonância Coletiva + Evolução permanente)
 * - Showdown Cósmico Texas Hold'em (Lógico 1, Ilógico 2, Impossível 3; Flop 3 cartas; Flerte, Fold, Call; Estigmas)
 */
export class FatumEngine {
  /* ======================================================================== */
  /*  ECONOMIA GLOBAL (SACO DO LIVRE-ARBÍTRIO, BANCA E ESTRELA DE 7 PONTAS)   */
  /* ======================================================================== */

  static getEconomy() {
    const raw = game.settings.get(SYSTEM_ID, "worldEconomy") ?? {};
    const bag = Array.isArray(raw.freeWillBag) ? raw.freeWillBag : ["black", "red"];
    const blackInBag = bag.filter((c) => c === "black").length;
    const redInBag = bag.filter((c) => c === "red").length;

    // Quantidade de jogadores ativos (logados no momento, não-GM; se só o GM estiver logado testando, conta 1)
    const loggedNonGmCount = game.users?.filter((u) => !u.isGM && u.active).length || 0;
    const onlinePlayersCount = loggedNonGmCount > 0 ? loggedNonGmCount : 1;

    // Configuração fixa do mundo (0 = detectar automaticamente jogadores ativos logados)
    let configuredFixed = 0;
    try {
      configuredFixed = Number(game.settings.get(SYSTEM_ID, "fixedPlayerCount")) || 0;
    } catch {
      configuredFixed = 0;
    }

    const activePlayersCount =
      configuredFixed > 0
        ? configuredFixed
        : Number(raw.playerCountOverride) > 0
          ? Number(raw.playerCountOverride)
          : onlinePlayersCount;

    const baseBonus = Number(raw.baseBonus) || 0;
    const freeWillLevel = 1 + baseBonus; // Nível de Livre-Arbítrio da mesa (começa em 1, sobe +1 a cada ciclo da Estrela)
    const maxFreeWill = freeWillLevel + activePlayersCount;

    const starPoints = raw.starPoints ?? {
      ponta1: false,
      ponta2: false,
      ponta3: false,
      ponta4: false,
      ponta5: false,
      ponta6: false,
      ponta7: false
    };
    const markedStarCount = Object.values(starPoints).filter(Boolean).length;

    return {
      ...raw,
      freeWillBag: bag,
      bagTotal: bag.length,
      blackInBag,
      redInBag,
      activePlayersCount,
      onlinePlayersCount,
      configuredFixed,
      baseBonus,
      freeWillLevel,
      maxFreeWill,
      bancaReserve: {
        black: Number(raw.bancaReserve?.black) || 0,
        red: Number(raw.bancaReserve?.red) || 0,
        total: (Number(raw.bancaReserve?.black) || 0) + (Number(raw.bancaReserve?.red) || 0)
      },
      starPoints,
      markedStarCount,
      starCyclesCompleted: Number(raw.starCyclesCompleted) || 0,
      apocalypseTriggers: Number(raw.apocalypseTriggers) || 0,
      activeShowdown: raw.activeShowdown ?? { active: false, stage: "idle" }
    };
  }

  static async updateEconomy(patch) {
    if (!game.user.isGM) {
      game.socket.emit(`system.${SYSTEM_ID}`, {
        type: "updateEconomy",
        patch
      });
      // Se o jogador tiver permissão ou for local, tenta atualizar ou aguarda o GM
      const activeGM = game.users.find((u) => u.isGM && u.active);
      if (activeGM) return;
    }
    const current = game.settings.get(SYSTEM_ID, "worldEconomy") ?? {};
    const merged = foundry.utils.mergeObject(foundry.utils.deepClone(current), patch, {
      inplace: false,
      overwrite: true
    });
    if (patch.freeWillBag) merged.freeWillBag = [...patch.freeWillBag];
    if (patch.activeShowdown) {
      merged.activeShowdown = foundry.utils.mergeObject(
        foundry.utils.deepClone(current.activeShowdown ?? {}),
        patch.activeShowdown,
        { inplace: false, overwrite: true }
      );
      if (patch.activeShowdown.drawnChips) {
        merged.activeShowdown.drawnChips = [...patch.activeShowdown.drawnChips];
      }
      if (patch.activeShowdown.playerCards) {
        merged.activeShowdown.playerCards = [...patch.activeShowdown.playerCards];
      }
      if (patch.activeShowdown.bancaCards) {
        merged.activeShowdown.bancaCards = [...patch.activeShowdown.bancaCards];
      }
      if (patch.activeShowdown.communityCards) {
        merged.activeShowdown.communityCards = [...patch.activeShowdown.communityCards];
      }
    }
    await game.settings.set(SYSTEM_ID, "worldEconomy", merged);
    return this.getEconomy();
  }

  /**
   * Preparação da Sessão às Cegas (Seção 3 do SRD):
   * - O Saco começa contendo todas as fichas disponíveis (padrão 50: 25 Pretas da Ordem + 25 Vermelhas da Entropia).
   * - O Arauto retira fichas do saco às cegas até que sobrem dentro dele exatamente a quantidade correspondente ao Livre-Arbítrio atual do grupo (1 + nº de jogadores + bônus da Estrela).
   * - As cores dentro do Saco permanecem 100% ocultas para todos (só são descobertas quando sacadas e quando voltam).
   */
  static async prepareSessionBlindBag({ playerCount = null, resetBanca = true } = {}) {
    const econ = this.getEconomy();
    let numPlayers = econ.onlinePlayersCount;
    if (playerCount !== null && Number(playerCount) > 0) {
      numPlayers = Number(playerCount);
      if (game.user.isGM) {
        await game.settings.set(SYSTEM_ID, "fixedPlayerCount", numPlayers);
      }
    } else if (econ.configuredFixed > 0) {
      numPlayers = econ.configuredFixed;
    }

    const freeWillLevel = 1 + econ.baseBonus;
    const targetFreeWill = freeWillLevel + numPlayers;
    const totalPool = Math.max(targetFreeWill * 2, Number(game.settings.get(SYSTEM_ID, "totalBagPoolSize")) || 50);
    const half = Math.ceil(totalPool / 2);

    const fullBag = [];
    for (let i = 0; i < half; i++) fullBag.push("black");
    for (let i = 0; i < half; i++) fullBag.push("red");

    // Embaralhamento Fisher-Yates
    for (let i = fullBag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [fullBag[i], fullBag[j]] = [fullBag[j], fullBag[i]];
    }

    // O Arauto retira fichas do saco às cegas até sobrar apenas targetFreeWill
    const initialTotal = fullBag.length;
    const removedCount = Math.max(0, initialTotal - targetFreeWill);
    while (fullBag.length > targetFreeWill) {
      const randIdx = Math.floor(Math.random() * fullBag.length);
      fullBag.splice(randIdx, 1);
    }

    const patch = {
      initialized: true,
      playerCountOverride: numPlayers,
      freeWillBag: fullBag
    };
    if (resetBanca) {
      patch.bancaReserve = { black: 0, red: 0 };
    }

    await this.updateEconomy(patch);

    await ChatMessage.create({
      content: `
        <div class="fatum-chat-card fatum-chat-economy">
          <div class="fatum-chat-header">
            <span class="fatum-suit-badge">🎒</span>
            <strong>PREPARAÇÃO DO SACO ÀS CEGAS</strong>
          </div>
          <div class="fatum-chat-body">
            <p>O Saco iniciou com <strong>${initialTotal} fichas</strong> (${half} Pretas e ${half} Vermelhas) e foi esvaziado às cegas (${removedCount} retiradas) até restarem <strong>${fullBag.length} fichas ocultas</strong> (Livre-Arbítrio Nível ${freeWillLevel} + ${numPlayers} jogador(es) ativo(s)).</p>
          </div>
        </div>`
    });

    return this.getEconomy();
  }

  /**
   * Puxa N fichas aleatoriamente (às cegas) do Saco do Livre-Arbítrio
   */
  static async drawBlindChipsFromBag(count = 1) {
    const econ = this.getEconomy();
    const bag = [...econ.freeWillBag];
    if (bag.length < count) {
      ui.notifications.warn(`O Saco do Livre-Arbítrio possui apenas ${bag.length} ficha(s) disponível(is) (necessário: ${count})!`);
      return null;
    }

    const drawn = [];
    for (let i = 0; i < count; i++) {
      const idx = Math.floor(Math.random() * bag.length);
      drawn.push(bag.splice(idx, 1)[0]);
    }

    await this.updateEconomy({ freeWillBag: bag });
    return drawn;
  }

  /**
   * Adiciona fichas específicas ao Saco do Livre-Arbítrio
   */
  static async addChipsToBag(chips = []) {
    const econ = this.getEconomy();
    const bag = [...econ.freeWillBag, ...chips];
    await this.updateEconomy({ freeWillBag: bag });
    return bag;
  }

  /**
   * Transfere 1 ficha do Saco do Livre-Arbítrio para a Reserva da Banca (ex: Carteirada ou Dom Ativo / Resistência)
   */
  static async spendChipFromBagToBanca({ reason = "Gasto de Livre-Arbítrio", actorName = "" } = {}) {
    const drawn = await this.drawBlindChipsFromBag(1);
    if (!drawn || drawn.length === 0) return null;
    const chipColor = drawn[0];
    const econ = this.getEconomy();
    const nextBanca = {
      black: econ.bancaReserve.black + (chipColor === "black" ? 1 : 0),
      red: econ.bancaReserve.red + (chipColor === "red" ? 1 : 0)
    };
    await this.updateEconomy({ bancaReserve: nextBanca });

    const chipLabel = chipColor === "black" ? "⚫ Ficha Preta (Ordem)" : "🔴 Ficha Vermelha (Entropia)";
    await ChatMessage.create({
      content: `
        <div class="fatum-chat-card fatum-chat-economy">
          <div class="fatum-chat-header">
            <span>🎒 ➡️ 🏦</span>
            <strong>${reason}</strong>
          </div>
          <div class="fatum-chat-body">
            <p>${actorName ? `<strong>${actorName}</strong> puxou` : "Foi puxada"} <strong>1 ${chipLabel}</strong> do Saco do Livre-Arbítrio para a Banca.</p>
          </div>
        </div>`
    });
    return chipColor;
  }

  /**
   * A Cobrança ou Intrusão da Banca (Arauto ➡️ Saco do Livre-Arbítrio):
   * O Arauto gasta 1 ficha da Reserva da Banca e joga no Saco do Livre-Arbítrio.
   */
  static async spendChipFromBancaToBag({ preferredColor = "any", reason = "A Cobrança da Banca", actorName = "", detail = "" } = {}) {
    const econ = this.getEconomy();
    let color = preferredColor;
    if (color === "any") {
      if (econ.bancaReserve.black > 0 && econ.bancaReserve.red > 0) {
        color = Math.random() < 0.5 ? "black" : "red";
      } else if (econ.bancaReserve.black > 0) {
        color = "black";
      } else if (econ.bancaReserve.red > 0) {
        color = "red";
      } else {
        // Se a reserva da Banca estiver zerada mas for uma Intrusão de Falha Crítica, gera 1 ficha cósmica
        color = Math.random() < 0.5 ? "black" : "red";
      }
    }

    const nextBanca = { ...econ.bancaReserve };
    if (color === "black" && nextBanca.black > 0) nextBanca.black--;
    else if (color === "red" && nextBanca.red > 0) nextBanca.red--;

    const nextBag = [...econ.freeWillBag, color];
    await this.updateEconomy({
      freeWillBag: nextBag,
      bancaReserve: { black: nextBanca.black, red: nextBanca.red }
    });

    const chipLabel = color === "black" ? "⚫ Ficha Preta (Ordem)" : "🔴 Ficha Vermelha (Entropia)";
    await ChatMessage.create({
      content: `
        <div class="fatum-chat-card fatum-chat-banca">
          <div class="fatum-chat-header">
            <span>🏦 ➡️ 🎒</span>
            <strong>${reason.toUpperCase()}</strong>
          </div>
          <div class="fatum-chat-body">
            <p>A Banca enviou <strong>1 ${chipLabel}</strong> para o <strong>Saco do Livre-Arbítrio</strong>${actorName ? ` contra <strong>${actorName}</strong>` : ""}!</p>
            ${detail ? `<blockquote class="fatum-flirt-quote">${detail}</blockquote>` : ""}
          </div>
        </div>`
    });
    return color;
  }

  /**
   * Seção 7: A Banca e a Inversão de Epifanias (Arauto queima fichas da Banca)
   * - 1 Preta: Inversão Angelical
   * - 1 Vermelha: Inversão Demoníaca
   * - 1 Preta + 1 Vermelha: Fogo Cruzado (Dispara o Dom Ativo contra a vontade no pior momento)
   */
  static async burnBancaForInversion(actor, mode = "angelic") {
    const econ = this.getEconomy();
    const reserve = { ...econ.bancaReserve };

    if (mode === "angelic") {
      if (reserve.black < 1) {
        ui.notifications.warn("A Banca precisa de pelo menos 1 Ficha Preta (Ordem) na reserva para Inversão Angelical!");
        return false;
      }
      reserve.black -= 1;
    } else if (mode === "demonic") {
      if (reserve.red < 1) {
        ui.notifications.warn("A Banca precisa de pelo menos 1 Ficha Vermelha (Entropia) na reserva para Inversão Demoníaca!");
        return false;
      }
      reserve.red -= 1;
    } else if (mode === "crossfire") {
      if (reserve.black < 1 || reserve.red < 1) {
        ui.notifications.warn("A Banca precisa de 1 Ficha Preta e 1 Ficha Vermelha para forçar o Fogo Cruzado!");
        return false;
      }
      reserve.black -= 1;
      reserve.red -= 1;
    }

    await this.updateEconomy({ bancaReserve: { black: reserve.black, red: reserve.red } });

    let title = "INVERSÃO DE EPIFANIA";
    let description = "";
    const ep = actor?.system?.epiphany;
    const epCfg = FATUM_CONFIG.epiphanies.find((e) => e.key === ep?.arcanaKey) ?? FATUM_CONFIG.epiphanies[0];

    if (mode === "angelic") {
      title = `⚫ INVERSÃO ANGELICAL — ${epCfg.name}`;
      description = epCfg.angelicInversion;
    } else if (mode === "demonic") {
      title = `🔴 INVERSÃO DEMONÍACA — ${epCfg.name}`;
      description = epCfg.demonicInversion;
    } else {
      title = `⚡ FOGO CRUZADO — ${epCfg.name}`;
      description = `Choque metafísico! O Dom Ativo (${epCfg.active}) dispara contra a vontade de ${actor?.name || "o Arcano"} no pior momento possível da cena!`;
    }

    if (actor) {
      await actor.update({ "system.epiphany.inversionState": mode });
    }

    await ChatMessage.create({
      content: `
        <div class="fatum-chat-card fatum-chat-inversion ${mode}">
          <div class="fatum-chat-header">
            <span>🔥</span>
            <strong>${title}</strong>
          </div>
          <div class="fatum-chat-body">
            <p>A Banca queimou fichas para parasitar a Epifania de <strong>${actor?.name || "Arcano"}</strong>:</p>
            <blockquote class="fatum-flirt-quote">${description}</blockquote>
          </div>
        </div>`
    });
    return true;
  }

  /**
   * Seção 3: Evolução pela Estrela de Sete Pontas (São Tomás de Aquino)
   * - Ressonância Coletiva: marca a ponta nas fichas de todos os jogadores e na reserva global.
   * - Bônus de Característica Pessoal: se estiver escrita na ficha do jogador, +1 Ficha imediata no Saco (Vermelha=Vício, Preta=Virtude).
   * - Ciclo Completo (7 pontas): limpa as 7 pontas e aumenta o Livre-Arbítrio permanente do grupo em +1.
   */
  static async triggerAquinasStarAxis({ axisIndex = 1, polarity = "vice", actor = null, personalMatch = null } = {}) {
    const axisCfg = FATUM_CONFIG.aquinasStar.find((a) => a.index === Number(axisIndex)) ?? FATUM_CONFIG.aquinasStar[0];
    const pointKey = axisCfg.key;
    const econ = this.getEconomy();

    const isPersonal =
      personalMatch !== null
        ? Boolean(personalMatch)
        : actor
          ? polarity === "vice"
            ? Number(actor.system?.morality?.viceAxis) === axisCfg.index
            : Number(actor.system?.morality?.virtueAxis) === axisCfg.index
          : false;

    const nextStarPoints = {
      ...econ.starPoints,
      [pointKey]: true
    };
    const nextBag = [...econ.freeWillBag];
    let bonusChipAdded = null;

    if (isPersonal) {
      bonusChipAdded = polarity === "vice" ? "red" : "black";
      nextBag.push(bonusChipAdded);
    }

    // Verifica se completou todas as 7 pontas da Estrela
    const allSevenMarked = Object.values(nextStarPoints).every(Boolean);
    let nextBaseBonus = econ.baseBonus;
    let nextCycles = econ.starCyclesCompleted;

    if (allSevenMarked) {
      for (const k of Object.keys(nextStarPoints)) nextStarPoints[k] = false;
      nextBaseBonus += 1;
      nextCycles += 1;
    }

    await this.updateEconomy({
      starPoints: nextStarPoints,
      freeWillBag: nextBag,
      baseBonus: nextBaseBonus,
      starCyclesCompleted: nextCycles
    });

    // Sincroniza a Estrela nas fichas de todos os Arcanos do mundo (Ressonância Coletiva)
    if (game.user.isGM) {
      const arcanos = game.actors.filter((a) => a.type === "arcano");
      for (const arc of arcanos) {
        await arc.update({
          [`system.morality.starPoints`]: nextStarPoints
        });
      }
    }

    const traitName = polarity === "vice" ? `Vício: ${axisCfg.vice}` : `Virtude: ${axisCfg.virtue}`;
    await ChatMessage.create({
      content: `
        <div class="fatum-chat-card fatum-chat-star">
          <div class="fatum-chat-header">
            <span>✡️</span>
            <strong>ESTRELA DE SETE PONTAS — RESSONÂNCIA</strong>
          </div>
          <div class="fatum-chat-body">
            <p><strong>${actor?.name || "Um Arcano"}</strong> sofreu as consequências em cena por sustentar <strong>${traitName}</strong> (Ponta #${axisCfg.index}).</p>
            <ul>
              <li><strong>Ressonância Coletiva:</strong> A Ponta #${axisCfg.index} (${axisCfg.label}) foi marcada para todo o grupo.</li>
              ${
                bonusChipAdded
                  ? `<li><strong>Característica Pessoal:</strong> +1 ${bonusChipAdded === "red" ? "🔴 Ficha Vermelha (Entropia)" : "⚫ Ficha Preta (Ordem)"} adicionada ao Saco do Livre-Arbítrio!</li>`
                  : `<li><em>Característica fora da ficha pessoal (sem ficha extra imediata, mas a ponta foi marcada).</em></li>`
              }
              ${
                allSevenMarked
                  ? `<li class="fatum-star-levelup">🌟 <strong>CICLO COMPLETO (7 PONTAS)!</strong> As pontas foram limpas, o <strong>Livre-Arbítrio Permanente do Grupo subiu em +1</strong> e cada jogador pode reformular seu Vício ou Virtude!</li>`
                  : ""
              }
            </ul>
          </div>
        </div>`
    });
  }

  /* ======================================================================== */
  /*  GERENCIAMENTO DE BARALHOS E ZONAS (INTEGRAÇÃO COM FOUNDRY CARDS)        */
  /* ======================================================================== */

  static buildStandard52CardsData() {
    const defaultImg = "icons/sundries/gaming/playing-cards-grey.webp";
    const suits = [
      { key: "clubs", symbol: "♣", label: "Paus" },
      { key: "hearts", symbol: "♥", label: "Copas" },
      { key: "diamonds", symbol: "♦", label: "Ouros" },
      { key: "spades", symbol: "♠", label: "Espadas" }
    ];
    const ranks = [
      { value: 2, short: "2", name: "2" },
      { value: 3, short: "3", name: "3" },
      { value: 4, short: "4", name: "4" },
      { value: 5, short: "5", name: "5" },
      { value: 6, short: "6", name: "6" },
      { value: 7, short: "7", name: "7" },
      { value: 8, short: "8", name: "8" },
      { value: 9, short: "9", name: "9" },
      { value: 10, short: "10", name: "10" },
      { value: 11, short: "J", name: "Valete (J)" },
      { value: 12, short: "Q", name: "Dama (Q)" },
      { value: 13, short: "K", name: "Rei (K)" },
      { value: 14, short: "A", name: "Ás (A)" }
    ];

    const list = [];
    for (const s of suits) {
      for (const r of ranks) {
        list.push({
          name: `${r.name} de ${s.label} (${r.short}${s.symbol})`,
          type: "base",
          suit: s.key,
          value: r.value,
          face: 0,
          faces: [
            {
              name: `${r.name} de ${s.label} (${r.short}${s.symbol})`,
              img: defaultImg,
              text: `${r.short}${s.symbol}`
            }
          ],
          back: { name: "O Véu Partido", img: defaultImg },
          flags: {
            [SYSTEM_ID]: {
              state: {
                shortLabel: `${r.short}${s.symbol}`,
                symbol: s.symbol,
                isRed: s.key === "hearts" || s.key === "diamonds"
              }
            }
          }
        });
      }
    }
    return list;
  }

  static buildTarot22CardsData() {
    const defaultImg = "icons/sundries/gaming/playing-cards-grey.webp";
    return FATUM_CONFIG.epiphanies.map((ep, idx) => ({
      name: ep.name,
      type: "base",
      suit: "tarot",
      value: idx,
      face: 0,
      faces: [
        {
          name: ep.name,
          img: defaultImg,
          text: `Passivo: ${ep.passive} | Ativo: ${ep.active}`
        }
      ],
      back: { name: "Tarô do Véu", img: defaultImg },
      flags: {
        [SYSTEM_ID]: {
          state: {
            arcanaKey: ep.key,
            arcanaNumber: ep.number,
            passive: ep.passive,
            active: ep.active
          }
        }
      }
    }));
  }

  static async ensureUserPrivateHand(user = game.user) {
    let hand = game.cards.find(
      (c) => c.type === "hand" && CardStateManager.getStackState(c).ownerUserId === user.id
    );
    if (!hand) {
      hand = game.cards.find((c) => c.type === "hand" && c.name === `Mão de ${user.name}`);
    }

    const privateOwnership = {
      default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE,
      [user.id]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER
    };

    if (!hand && game.user.isGM) {
      hand = await Cards.create({
        name: `Mão de ${user.name}`,
        type: "hand",
        img: "icons/sundries/gaming/playing-cards-grey.webp",
        ownership: privateOwnership,
        flags: {
          [SYSTEM_ID]: {
            stackState: {
              gameMode: "fatum",
              zoneType: "hand",
              ownerUserId: user.id
            }
          }
        }
      });
    }
    return hand;
  }

  static async bootstrapWorldZones({ notify = false } = {}) {
    const defaultImg = "icons/sundries/gaming/playing-cards-grey.webp";
    const sharedOwnership = { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER };

    let deck = game.cards.find(
      (c) => c.type === "deck" && CardStateManager.getStackState(c).zoneType === "deck"
    ) ?? game.cards.find((c) => c.type === "deck");

    if (!deck) {
      deck = await Cards.create({
        name: "Baralho do Destino (52 Cartas)",
        type: "deck",
        img: defaultImg,
        ownership: sharedOwnership,
        cards: this.buildStandard52CardsData(),
        flags: {
          [SYSTEM_ID]: {
            stackState: { gameMode: "fatum", zoneType: "deck" }
          }
        }
      });
      await deck.shuffle({ chatNotification: false });
    }

    let communityPile = game.cards.find(
      (c) => c.type === "pile" && CardStateManager.getStackState(c).zoneType === "community"
    );
    if (!communityPile) {
      communityPile = await Cards.create({
        name: "A Mesa da Banca (Flop & Showdown)",
        type: "pile",
        img: defaultImg,
        ownership: sharedOwnership,
        flags: {
          [SYSTEM_ID]: {
            stackState: { gameMode: "fatum", zoneType: "community" }
          }
        }
      });
    }

    let discardPile = game.cards.find(
      (c) =>
        c.type === "pile" &&
        c.id !== communityPile.id &&
        CardStateManager.getStackState(c).zoneType === "discard"
    );
    if (!discardPile) {
      discardPile = await Cards.create({
        name: "Descarte do Destino",
        type: "pile",
        img: defaultImg,
        ownership: sharedOwnership,
        flags: {
          [SYSTEM_ID]: {
            stackState: { gameMode: "fatum", zoneType: "discard" }
          }
        }
      });
    }

    let tarotDeck = game.cards.find(
      (c) => c.type === "deck" && CardStateManager.getStackState(c).zoneType === "tarot"
    );
    if (!tarotDeck) {
      tarotDeck = await Cards.create({
        name: "Baralho de Tarô (22 Arcanos Maiores)",
        type: "deck",
        img: defaultImg,
        ownership: sharedOwnership,
        cards: this.buildTarot22CardsData(),
        flags: {
          [SYSTEM_ID]: {
            stackState: { gameMode: "fatum", zoneType: "tarot" }
          }
        }
      });
      await tarotDeck.shuffle({ chatNotification: false });
    }

    let tarotTakenPile = game.cards.find(
      (c) => c.type === "pile" && CardStateManager.getStackState(c).zoneType === "tarot_taken"
    );
    if (!tarotTakenPile) {
      tarotTakenPile = await Cards.create({
        name: "Arcanos Maiores Vinculados",
        type: "pile",
        img: defaultImg,
        ownership: sharedOwnership,
        flags: {
          [SYSTEM_ID]: {
            stackState: { gameMode: "fatum", zoneType: "tarot_taken" }
          }
        }
      });
    }

    if (game.user.isGM) {
      for (const u of game.users.contents) {
        await this.ensureUserPrivateHand(u);
      }
    }

    if (notify) {
      ui.notifications.info("Fatum Fractum | Baralho do Destino (52), Tarô (22), Descarte e Mesa da Banca prontos!");
    }

    return { deck, communityPile, discardPile, tarotDeck, tarotTakenPile };
  }

  static getZones() {
    const deck =
      game.cards?.find((c) => c.type === "deck" && CardStateManager.getStackState(c).zoneType === "deck") ??
      game.cards?.find((c) => c.type === "deck" && CardStateManager.getStackState(c).zoneType !== "tarot") ??
      null;
    const tarotDeck =
      game.cards?.find((c) => c.type === "deck" && CardStateManager.getStackState(c).zoneType === "tarot") ??
      null;
    const tarotTakenPile =
      game.cards?.find((c) => c.type === "pile" && CardStateManager.getStackState(c).zoneType === "tarot_taken") ??
      null;
    const communityPile =
      game.cards?.find((c) => c.type === "pile" && CardStateManager.getStackState(c).zoneType === "community") ??
      null;
    const discardPile =
      game.cards?.find(
        (c) => c.type === "pile" && c.id !== communityPile?.id && CardStateManager.getStackState(c).zoneType === "discard"
      ) ??
      null;
    const playerHand =
      game.cards?.find((c) => c.type === "hand" && CardStateManager.getStackState(c).ownerUserId === game.user.id) ??
      game.cards?.find((c) => c.type === "hand" && c.name === `Mão de ${game.user.name}`) ??
      null;

    return { deck, tarotDeck, tarotTakenPile, communityPile, discardPile, playerHand };
  }

  /* ======================================================================== */
  /*  SEÇÃO 6: O RELÓGIO DO APOCALIPSE (BARALHO VAZIO)                        */
  /* ======================================================================== */

  static async triggerApocalypseClock(deck, { livingCharactersOverride = null } = {}) {
    const livingArcanos =
      livingCharactersOverride !== null
        ? Number(livingCharactersOverride)
        : Math.max(
            1,
            game.actors.filter((a) => a.type === "arcano" && a.system?.wounds?.aliveInScene !== false).length ||
              this.getEconomy().activePlayersCount
          );

    const econ = this.getEconomy();
    let addBlack = 0;
    let addRed = 0;
    for (let i = 0; i < livingArcanos; i++) {
      if (i % 2 === 0) addBlack++;
      else addRed++;
    }

    await this.updateEconomy({
      bancaReserve: {
        black: econ.bancaReserve.black + addBlack,
        red: econ.bancaReserve.red + addRed
      },
      apocalypseTriggers: econ.apocalypseTriggers + 1
    });

    if (deck) {
      await deck.recall({ chatNotification: false });
      await deck.shuffle({ chatNotification: false });
    }

    await ChatMessage.create({
      content: `
        <div class="fatum-chat-card fatum-chat-apocalypse">
          <div class="fatum-chat-header">
            <span>🕰️</span>
            <strong>O RELÓGIO DO APOCALIPSE — IMPOSTO CÓSMICO!</strong>
          </div>
          <div class="fatum-chat-body">
            <p>A 52ª carta do Baralho do Destino foi sacada! O Véu estremece.</p>
            <p><strong>A Banca</strong> recolheu <strong>+${livingArcanos} Ficha(s)</strong> (⚫ +${addBlack} | 🔴 +${addRed}) equivalente aos personagens vivos na cena e reembaralhou o Descarte!</p>
          </div>
        </div>`
    });
  }

  /* ======================================================================== */
  /*  SEÇÃO 2: RESOLUÇÃO DE TESTES E AÇÃO (CAOS VS. CONTROLE)                 */
  /* ======================================================================== */

  static formatCardSummary(card) {
    const suitCfg = FATUM_CONFIG.suits[card.suit] ?? FATUM_CONFIG.suits.clubs;
    const rankMap = { 14: "A", 13: "K", 12: "Q", 11: "J" };
    const shortRank = rankMap[card.value] ?? String(card.value);
    return {
      id: card.id,
      name: card.name,
      suit: card.suit,
      suitLabel: suitCfg.label,
      symbol: suitCfg.symbol,
      isRed: suitCfg.isRed,
      value: Number(card.value) || 0,
      shortLabel: `${shortRank}${suitCfg.symbol}`
    };
  }

  /**
   * Executa um Teste Oficial de Fatum Fractum:
   * 1. Saca do topo do Baralho do Destino um número de cartas igual ao Atributo (1 a 5).
   * 2. Se a última carta for sacada, dispara o Relógio do Apocalipse (Imposto Cósmico + Reset).
   * 3. Conta sucessos de cartas (Naipe Exato = 1 Sucesso) + Especialização (+0 a +3 Sucessos Automáticos).
   * 4. Verifica Falha Crítica (O Olho da Banca): 0 cartas do Naipe Exato E a maior carta da mão pertence ao Naipe Oposto.
   * 5. Fluxo do Baralho: Apenas as cartas do Naipe Exato vão para o Descarte; todas as demais retornam imediatamente para o FUNDO do baralho.
   */
  static async performSkillTest({
    actor,
    attributeKey = "physical",
    specializationId = null,
    focusId = null,
    customSpecBonus = 0,
    difficulty = 2,
    tacticalAdvantage = 0,
    label = ""
  } = {}) {
    let { deck, discardPile } = this.getZones();
    if (!deck || !discardPile) {
      const setup = await this.bootstrapWorldZones({ notify: false });
      deck = setup.deck;
      discardPile = setup.discardPile;
    }

    const attrCfg = FATUM_CONFIG.attributes[attributeKey] ?? FATUM_CONFIG.attributes.physical;
    const attrScore = Math.min(5, Math.max(1, Number(actor?.system?.attributes?.[attributeKey]?.value) || 2));
    const diffValue = Math.max(0, Number(difficulty) ?? 2);

    let specName = "0 - Ignorante (+0)";
    let specBonus = Number(customSpecBonus) || 0;
    if (specializationId && actor) {
      const specItem = actor.items.get(specializationId);
      if (specItem) {
        const focuses = Array.isArray(specItem.system.focuses) ? specItem.system.focuses : [];
        const selectedFocus = focusId ? focuses.find((f) => f.id === focusId) : null;
        if (selectedFocus) {
          specBonus = selectedFocus.tier === "master" ? 3 : 2;
          const tierLabel = selectedFocus.tier === "master" ? "Mestre (+3)" : "Especialista (+2)";
          specName = `${specItem.name} — ${selectedFocus.name || tierLabel} [${tierLabel}]`;
        } else {
          const isTrained = Boolean(specItem.system.trained || specItem.system.rank >= 1);
          specBonus = isTrained ? 1 : 0;
          specName = isTrained
            ? `${specItem.name} — Treinado (+1)`
            : `${specItem.name} — Ignorante (+0)`;
        }
      }
    } else if (specBonus > 0) {
      specName = `${FATUM_CONFIG.specializationRanks[specBonus]?.label ?? "Treinado"} (+${specBonus})`;
    }

    const autoSuccesses = specBonus + (Number(tacticalAdvantage) || 0);

    // Dificuldade 0 (Trivial): Não testa, apenas narra
    if (diffValue === 0) {
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: `
          <div class="fatum-chat-card fatum-chat-test success">
            <div class="fatum-chat-header">
              <span class="fatum-suit-badge ${attrCfg.isRed ? "is-red" : ""}">${attrCfg.symbol}</span>
              <strong>${label || `Ação Trivial (${attrCfg.suitLabel})`}</strong>
            </div>
            <div class="fatum-chat-body">
              <p><strong>Dificuldade 0 (Trivial):</strong> ${actor?.name || "O Arcano"} realiza a ação sem precisar sacar contra o Véu.</p>
            </div>
          </div>`
      });
      return { trivial: true, success: true };
    }

    // Ordena as cartas disponíveis do topo para o fundo
    let available = [...deck.availableCards].sort((a, b) => a.sort - b.sort);
    const drawnRaw = [];
    let apocalypseTriggered = false;

    for (let i = 0; i < attrScore; i++) {
      if (available.length === 0) {
        await this.triggerApocalypseClock(deck);
        apocalypseTriggered = true;
        available = [...deck.availableCards].sort((a, b) => a.sort - b.sort);
      }
      const nextCard = available.shift();
      if (nextCard) drawnRaw.push(nextCard);
    }

    // Se exatamente a última carta do baralho foi sacada agora
    if (available.length === 0 && !apocalypseTriggered) {
      apocalypseTriggered = true;
    }

    const targetSuit = attrCfg.suit;
    const oppositeSuit = attrCfg.oppositeSuit;

    const drawnCards = drawnRaw.map((c) => {
      const summary = this.formatCardSummary(c);
      return {
        ...summary,
        isTargetSuit: c.suit === targetSuit,
        isOppositeSuit: c.suit === oppositeSuit
      };
    });

    const cardSuccesses = drawnCards.filter((c) => c.isTargetSuit).length;
    const totalSuccesses = cardSuccesses + autoSuccesses;

    // Verificação de Falha Crítica (O Olho da Banca):
    // 0 cartas do Naipe Exato E a maior carta da mão pertence ao Naipe Oposto
    let maxVal = -1;
    for (const c of drawnCards) {
      if (c.value > maxVal) maxVal = c.value;
    }
    const highestCards = drawnCards.filter((c) => c.value === maxVal);
    const hasOppositeAsHighest = highestCards.some((c) => c.isOppositeSuit);
    const isCriticalFailure = cardSuccesses === 0 && hasOppositeAsHighest;
    const criticalTriggerCard = highestCards.find((c) => c.isOppositeSuit) ?? null;

    // Seção 2.6: Destino das Cartas (O Fluxo do Baralho)
    // Apenas as cartas do Naipe Exato (que geraram sucessos) vão para o Descarte.
    // Todas as demais cartas retornam imediatamente para o FUNDO do baralho.
    const successCardIds = drawnCards.filter((c) => c.isTargetSuit).map((c) => c.id);
    const nonSuccessCardIds = drawnCards.filter((c) => !c.isTargetSuit).map((c) => c.id);

    if (successCardIds.length > 0 && discardPile) {
      await deck.pass(discardPile, successCardIds, {
        updateData: { face: 0 },
        chatNotification: false
      });
    }

    if (nonSuccessCardIds.length > 0) {
      const remainingInDeck = [...deck.availableCards].sort((a, b) => a.sort - b.sort);
      const maxSort = remainingInDeck.length ? remainingInDeck[remainingInDeck.length - 1].sort : 0;
      const bottomUpdates = nonSuccessCardIds.map((id, idx) => ({
        _id: id,
        sort: maxSort + (idx + 1) * 100
      }));
      await deck.updateEmbeddedDocuments("Card", bottomUpdates);
    }

    if (apocalypseTriggered && deck.availableCards.length === 0) {
      await this.triggerApocalypseClock(deck);
    }

    const meetsDifficulty = totalSuccesses >= diffValue;
    const hasAutoPassDilemma = isCriticalFailure && autoSuccesses >= diffValue;
    const isSuccess = meetsDifficulty && !isCriticalFailure;
    const stuntsCount = isSuccess ? Math.max(0, totalSuccesses - diffValue) : 0;

    const testState = {
      actorId: actor?.id ?? null,
      actorName: actor?.name ?? game.user.name,
      attributeKey,
      attrScore,
      targetSuit,
      oppositeSuit,
      specName,
      specBonus,
      tacticalAdvantage,
      autoSuccesses,
      difficulty: diffValue,
      drawnCards,
      cardSuccesses,
      totalSuccesses,
      isCriticalFailure,
      criticalTriggerCard,
      hasAutoPassDilemma,
      isSuccess,
      stuntsCount,
      carteiradaUsed: false,
      dilemmaResolved: false
    };

    const cardsHtml = drawnCards
      .map(
        (c) => `
        <div class="fatum-mini-card ${c.isRed ? "is-red" : ""} ${c.isTargetSuit ? "is-hit" : ""} ${c.isOppositeSuit && isCriticalFailure && c.value === maxVal ? "is-crit-fail" : ""}" title="${c.name}">
          <span class="fatum-mini-rank">${c.shortLabel}</span>
          <span class="fatum-mini-tag">${c.isTargetSuit ? "✓ Descarte" : "↩ Fundo"}</span>
        </div>`
      )
      .join("");

    let statusBanner = "";
    if (hasAutoPassDilemma) {
      statusBanner = `
        <div class="fatum-crit-dilemma-box">
          <div class="fatum-crit-title">👁️ O OLHO DA BANCA (FALHA CRÍTICA COM SUCESSOS AUTOMÁTICOS!)</div>
          <p>Você não sacou nenhuma carta de <strong>${attrCfg.suitLabel} (${attrCfg.symbol})</strong> e sua maior carta foi do Naipe Oposto (<strong>${criticalTriggerCard?.shortLabel}</strong>), mas sua Especialização garante <strong>${autoSuccesses} sucesso(s) automático(s)</strong> (Dificuldade ${diffValue}). Escolha seu destino:</p>
          <div class="fatum-chat-actions-row">
            <button type="button" class="fatum-chat-btn danger" data-fatum-action="critMiserableFail">
              💀 1. Fracasso Miserável (Ignorar Bônus)
            </button>
            <button type="button" class="fatum-chat-btn gold" data-fatum-action="critBancaIntrusion">
              🏦 2. Intrusão da Banca (Manter Sucesso +1 Ficha no Saco)
            </button>
          </div>
        </div>`;
    } else if (isCriticalFailure) {
      statusBanner = `
        <div class="fatum-outcome-banner crit-fail">
          👁️ <strong>FALHA CRÍTICA (O OLHO DA BANCA)!</strong> Maior carta no Naipe Oposto (${criticalTriggerCard?.shortLabel}).
        </div>`;
    } else if (isSuccess) {
      statusBanner = `
        <div class="fatum-outcome-banner success">
          ✨ <strong>SUCESSO!</strong> (${totalSuccesses} de ${diffValue} exigidos)
          ${stuntsCount > 0 ? `<div class="fatum-stunt-badge">🔥 <strong>+${stuntsCount} Façanha(s) Disponível(is)!</strong> (Letalidade, Rapidez, Informação Oculta, Vantagem Tática ou Desarmar/Destruir)</div>` : ""}
        </div>`;
    } else {
      statusBanner = `
        <div class="fatum-outcome-banner fail">
          ❌ <strong>FALHA</strong> (${totalSuccesses} de ${diffValue} exigidos)
        </div>`;
    }

    const carteiradaHtml = !isSuccess
      ? `
        <div class="fatum-carteirada-box">
          <button type="button" class="fatum-chat-btn carteirada" data-fatum-action="useCarteirada" title="Se a ação tiver tudo a ver com seu Conceito, gasta 1 Ficha para a Banca, descarta 1 carta e saca 1 nova">
            🪪 Dar Carteirada pelo Conceito (1 Ficha ➡️ Banca | Trocar 1 Carta)
          </button>
        </div>`
      : "";

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      flags: {
        [SYSTEM_ID]: {
          testState
        }
      },
      content: `
        <div class="fatum-chat-card fatum-chat-test">
          <div class="fatum-chat-header">
            <span class="fatum-suit-badge ${attrCfg.isRed ? "is-red" : ""}">${attrCfg.symbol}</span>
            <div>
              <strong>${label || `Teste de ${attrCfg.suitLabel}`}</strong>
              <div class="fatum-chat-sub">${actor?.name || game.user.name} • Dificuldade ${diffValue}</div>
            </div>
          </div>
          <div class="fatum-chat-body">
            <div class="fatum-cards-strip">${cardsHtml}</div>
            <div class="fatum-math-row">
              <span>🃏 Cartas (${attrCfg.symbol}): <strong>${cardSuccesses}</strong></span>
              <span>🎯 ${specName}: <strong>+${autoSuccesses}</strong></span>
              <span>∑ Total: <strong>${totalSuccesses} / ${diffValue}</strong></span>
            </div>
            ${statusBanner}
            ${carteiradaHtml}
            <div class="fatum-deck-footer">
              Baralho do Destino: <strong>${deck.availableCards.length}</strong> restantes | Descarte: <strong>${discardPile?.cards.size ?? 0}</strong>
            </div>
          </div>
        </div>`
    });

    return testState;
  }

  /**
   * Passo 3: A Carteirada (Jogador ➡️ Banca)
   * Se o teste falhar mas a ação tiver tudo a ver com o seu Conceito/Acesso,
   * o jogador gasta 1 Ficha direto para a Banca, descarta 1 carta da mão do teste e saca 1 nova.
   */
  static async applyCarteiradaOnMessage(message) {
    const testState = message.getFlag(SYSTEM_ID, "testState");
    if (!testState || testState.carteiradaUsed) {
      ui.notifications.warn("A Carteirada já foi utilizada neste teste.");
      return;
    }

    const chipSpent = await this.spendChipFromBagToBanca({
      reason: "A Carteirada (Conceito)",
      actorName: testState.actorName
    });
    if (!chipSpent) return;

    let { deck, discardPile } = this.getZones();
    if (!deck) {
      const setup = await this.bootstrapWorldZones();
      deck = setup.deck;
      discardPile = setup.discardPile;
    }

    if (deck.availableCards.length === 0) {
      await this.triggerApocalypseClock(deck);
    }

    const available = [...deck.availableCards].sort((a, b) => a.sort - b.sort);
    const newCardRaw = available[0];
    if (!newCardRaw) return;

    const attrCfg = FATUM_CONFIG.attributes[testState.attributeKey] ?? FATUM_CONFIG.attributes.physical;
    const newCard = {
      ...this.formatCardSummary(newCardRaw),
      isTargetSuit: newCardRaw.suit === testState.targetSuit,
      isOppositeSuit: newCardRaw.suit === testState.oppositeSuit
    };

    // Substitui a carta de falha (priorizando a maior carta do naipe oposto que causou falha crítica)
    const updatedCards = [...testState.drawnCards];
    let replaceIdx = updatedCards.findIndex((c) => !c.isTargetSuit && c.isOppositeSuit);
    if (replaceIdx === -1) replaceIdx = updatedCards.findIndex((c) => !c.isTargetSuit);
    if (replaceIdx === -1) replaceIdx = 0;

    const replacedCard = updatedCards[replaceIdx];
    updatedCards[replaceIdx] = newCard;

    // Destino da nova carta sacada
    if (newCard.isTargetSuit && discardPile) {
      await deck.pass(discardPile, [newCardRaw.id], {
        updateData: { face: 0 },
        chatNotification: false
      });
    } else {
      const maxSort = available.length ? available[available.length - 1].sort : 0;
      await deck.updateEmbeddedDocuments("Card", [{ _id: newCardRaw.id, sort: maxSort + 100 }]);
    }

    const cardSuccesses = updatedCards.filter((c) => c.isTargetSuit).length;
    const totalSuccesses = cardSuccesses + testState.autoSuccesses;
    const maxVal = Math.max(...updatedCards.map((c) => c.value));
    const highestCards = updatedCards.filter((c) => c.value === maxVal);
    const isCriticalFailure = cardSuccesses === 0 && highestCards.some((c) => c.isOppositeSuit);
    const isSuccess = totalSuccesses >= testState.difficulty && !isCriticalFailure;
    const stuntsCount = isSuccess ? Math.max(0, totalSuccesses - testState.difficulty) : 0;

    const nextState = {
      ...testState,
      drawnCards: updatedCards,
      cardSuccesses,
      totalSuccesses,
      isCriticalFailure,
      isSuccess,
      stuntsCount,
      carteiradaUsed: true
    };

    await message.setFlag(SYSTEM_ID, "testState", nextState);

    await ChatMessage.create({
      content: `
        <div class="fatum-chat-card fatum-chat-test">
          <div class="fatum-chat-header">
            <span>🪪</span>
            <strong>CARTEIRADA APLICADA — ${testState.actorName}</strong>
          </div>
          <div class="fatum-chat-body">
            <p>Descartou <strong>[${replacedCard?.shortLabel}]</strong> e sacou <strong>[${newCard.shortLabel}]</strong>!</p>
            <p>Novo Total: <strong>${totalSuccesses} / ${testState.difficulty}</strong> (${attrCfg.symbol} Cartas: ${cardSuccesses} + Especialização: +${testState.autoSuccesses})</p>
            <div class="fatum-outcome-banner ${isSuccess ? "success" : "fail"}">
              ${isSuccess ? `✨ <strong>SUCESSO PELA CARTEIRADA!</strong>${stuntsCount > 0 ? ` (+${stuntsCount} Façanha)` : ""}` : "❌ <strong>AINDA FALHOU</strong>"}
            </div>
          </div>
        </div>`
    });
  }

  /* ======================================================================== */
  /*  AVALIADOR DE MÃOS DE TEXAS HOLD'EM (SHOWDOWN CÓSMICO 5 CARTAS)          */
  /* ======================================================================== */

  static rankLabel(val) {
    const map = {
      14: "Ás",
      13: "Rei",
      12: "Dama",
      11: "Valete",
      10: "10",
      9: "9",
      8: "8",
      7: "7",
      6: "6",
      5: "5",
      4: "4",
      3: "3",
      2: "2"
    };
    return map[val] ?? String(val);
  }

  static evaluateFiveCards(five) {
    const values = five.map((c) => Number(c.value)).sort((a, b) => b - a);
    const suits = five.map((c) => c.suit);
    const isFlush = suits.length === 5 && suits.every((s) => s === suits[0]);

    const uniqueVals = [...new Set(values)];
    let isStraight = false;
    let straightHigh = values[0];

    if (uniqueVals.length === 5) {
      if (uniqueVals[0] - uniqueVals[4] === 4) {
        isStraight = true;
        straightHigh = uniqueVals[0];
      } else if (
        uniqueVals[0] === 14 &&
        uniqueVals[1] === 5 &&
        uniqueVals[2] === 4 &&
        uniqueVals[3] === 3 &&
        uniqueVals[4] === 2
      ) {
        isStraight = true;
        straightHigh = 5;
      }
    }

    const counts = new Map();
    for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
    const groups = [...counts.entries()].sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return b[0] - a[0];
    });
    const tiebreakers = groups.map((g) => g[0]);

    if (isFlush && isStraight) {
      if (straightHigh === 14) return { category: 9, name: "Royal Flush", tiebreakers: [14] };
      return { category: 8, name: `Straight Flush (Alta de ${this.rankLabel(straightHigh)})`, tiebreakers: [straightHigh] };
    }
    if (groups[0][1] === 4) {
      return { category: 7, name: `Quadra de ${this.rankLabel(groups[0][0])}`, tiebreakers };
    }
    if (groups[0][1] === 3 && groups[1]?.[1] === 2) {
      return { category: 6, name: `Full House (${this.rankLabel(groups[0][0])} e ${this.rankLabel(groups[1][0])})`, tiebreakers };
    }
    if (isFlush) {
      return { category: 5, name: `Flush (Alta de ${this.rankLabel(values[0])})`, tiebreakers: values };
    }
    if (isStraight) {
      return { category: 4, name: `Sequência (Alta de ${this.rankLabel(straightHigh)})`, tiebreakers: [straightHigh] };
    }
    if (groups[0][1] === 3) {
      return { category: 3, name: `Trinca de ${this.rankLabel(groups[0][0])}`, tiebreakers };
    }
    if (groups[0][1] === 2 && groups[1]?.[1] === 2) {
      return { category: 2, name: `Dois Pares (${this.rankLabel(groups[0][0])} e ${this.rankLabel(groups[1][0])})`, tiebreakers };
    }
    if (groups[0][1] === 2) {
      return { category: 1, name: `Par de ${this.rankLabel(groups[0][0])}`, tiebreakers };
    }
    return { category: 0, name: `Carta Alta (${this.rankLabel(values[0])})`, tiebreakers: values };
  }

  static compareEvaluations(evalA, evalB) {
    if (evalA.category !== evalB.category) {
      return evalA.category > evalB.category ? 1 : -1;
    }
    const len = Math.max(evalA.tiebreakers.length, evalB.tiebreakers.length);
    for (let i = 0; i < len; i++) {
      const a = evalA.tiebreakers[i] ?? 0;
      const b = evalB.tiebreakers[i] ?? 0;
      if (a !== b) return a > b ? 1 : -1;
    }
    return 0;
  }

  static evaluateBestHand(cards = []) {
    if (!cards || cards.length < 5) {
      if (!cards || cards.length === 0) return { category: -1, name: "Sem cartas", tiebreakers: [] };
      const vals = cards.map((c) => Number(c.value)).sort((a, b) => b - a);
      if (vals.length >= 2 && vals[0] === vals[1]) {
        return { category: 1, name: `Par de ${this.rankLabel(vals[0])}`, tiebreakers: vals };
      }
      return { category: 0, name: `Carta Alta (${this.rankLabel(vals[0])})`, tiebreakers: vals };
    }

    let best = null;
    const n = cards.length;
    for (let i = 0; i < n - 4; i++) {
      for (let j = i + 1; j < n - 3; j++) {
        for (let k = j + 1; k < n - 2; k++) {
          for (let l = k + 1; l < n - 1; l++) {
            for (let m = l + 1; m < n; m++) {
              const combo = [cards[i], cards[j], cards[k], cards[l], cards[m]];
              const current = this.evaluateFiveCards(combo);
              if (!best || this.compareEvaluations(current, best) > 0) {
                best = current;
              }
            }
          }
        }
      }
    }
    return best;
  }

  /* ======================================================================== */
  /*  SEÇÃO 4: O SHOWDOWN CÓSMICO (DOBRAR A REALIDADE CONTRA A BANCA)         */
  /* ======================================================================== */

  /**
   * Inicia um Showdown Cósmico na Mesa da Banca:
   * 1. Verifica limite de 1x por sessão do Arcano.
   * 2. Puxa 1 (Lógico), 2 (Ilógico) ou 3 (Impossível) fichas às cegas do Saco do Livre-Arbítrio.
   * 3. Determina Matiz das Cores (Maioria Preta = Cúria Celeste; Maioria Vermelha = Círculos; Empate = Banca escolhe).
   * 4. Saca 2 cartas em segredo para o Jogador, 2 cartas em segredo para a Banca e abre 3 cartas comunitárias (O Flop) no centro da Mesa da Banca.
   */
  static async initiateCosmicShowdown({
    actor,
    wish = "Dobrar a realidade!",
    degree = 1,
    ignoreSessionLimit = false
  } = {}) {
    if (actor && actor.system?.showdown?.usedThisSession && !ignoreSessionLimit && !game.user.isGM) {
      ui.notifications.warn(`${actor.name} já convocou seu Showdown Cósmico nesta sessão (Limite: 1 vez por sessão)!`);
      return null;
    }

    const chipCount = Math.min(3, Math.max(1, Number(degree) || 1));
    const drawnChips = await this.drawBlindChipsFromBag(chipCount);
    if (!drawnChips) return null;

    const blackCount = drawnChips.filter((c) => c === "black").length;
    const redCount = drawnChips.filter((c) => c === "red").length;
    const dominance = blackCount > redCount ? "order" : redCount > blackCount ? "entropy" : "tie";

    let { deck, communityPile } = this.getZones();
    if (!deck || !communityPile) {
      const setup = await this.bootstrapWorldZones();
      deck = setup.deck;
      communityPile = setup.communityPile;
    }

    // Se o baralho tiver menos de 7 cartas para o Showdown, dispara o Relógio do Apocalipse antes
    if (deck.availableCards.length < 7) {
      await this.triggerApocalypseClock(deck);
    }

    const available = [...deck.availableCards].sort((a, b) => a.sort - b.sort);
    const rawSelection = available.slice(0, 7);
    const playerCards = [this.formatCardSummary(rawSelection[0]), this.formatCardSummary(rawSelection[1])];
    const bancaCards = [this.formatCardSummary(rawSelection[2]), this.formatCardSummary(rawSelection[3])];
    const communityCards = [
      this.formatCardSummary(rawSelection[4]),
      this.formatCardSummary(rawSelection[5]),
      this.formatCardSummary(rawSelection[6])
    ];

    // Coloca as 3 cartas do Flop abertas na Pilha da Mesa Comunitária do Foundry
    const existingCommunityIds = communityPile.cards.map((c) => c.id);
    if (existingCommunityIds.length > 0) {
      await communityPile.pass(deck, existingCommunityIds, { chatNotification: false });
    }
    const flopIds = [rawSelection[4].id, rawSelection[5].id, rawSelection[6].id];
    await deck.pass(communityPile, flopIds, {
      updateData: {
        face: 0,
        [`flags.${SYSTEM_ID}.state.boardRole`]: "community"
      },
      chatNotification: false
    });

    if (actor) {
      await actor.update({
        "system.showdown.usedThisSession": true,
        "system.showdown.lastWish": wish
      });
    }

    const degreeCfg = FATUM_CONFIG.showdownDegrees[chipCount];
    const showdownState = {
      active: true,
      stage: "flirt_banca", // Arauto faz o primeiro Flerte
      actorId: actor?.id ?? null,
      actorName: actor?.name ?? game.user.name,
      userId: game.user.id,
      wish,
      degree: chipCount,
      degreeLabel: degreeCfg.label,
      drawnChips,
      blackCount,
      redCount,
      dominance,
      tiebreakerChoice: "order",
      playerCards,
      bancaCards,
      communityCards,
      bancaFlirtText: "",
      playerFlirtText: "",
      playerFlirted: false,
      channeledEpiphany: false,
      outcome: null,
      resultSummary: ""
    };

    await this.updateEconomy({ activeShowdown: showdownState });

    const chipIcons = drawnChips.map((c) => (c === "black" ? "⚫ Preta" : "🔴 Vermelha")).join(" | ");
    const dominanceText =
      dominance === "order"
        ? "⚫ Maioria Preta — Intervenção da Cúria Celeste (Simetria Implacável & Rigor Frio)"
        : dominance === "entropy"
          ? "🔴 Maioria Vermelha — Intervenção dos Círculos (Caos Visceral & Ruína Súbita)"
          : "⚖️ Empate de Cores (Ilógico) — A Banca escolhe qual lado intervém!";

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="fatum-chat-card fatum-chat-showdown">
          <div class="fatum-chat-header">
            <span>🃏</span>
            <strong>SHOWDOWN CÓSMICO CONVOCADO!</strong>
          </div>
          <div class="fatum-chat-body">
            <p><strong>${showdownState.actorName}</strong> pausou a realidade e convocou <strong>A Banca</strong>!</p>
            <blockquote class="fatum-wish-quote">"${wish}"</blockquote>
            <p><strong>Grau da Dobra:</strong> ${degreeCfg.label} (${chipIcons})</p>
            <p><strong>Matiz Cósmico:</strong> ${dominanceText}</p>
            <p><strong>O Flop na Mesa:</strong> ${communityCards.map((c) => `<strong>[${c.shortLabel}]</strong>`).join(" ")}</p>
            <p class="fatum-step-prompt">🎩 <em>Aguardando o Flerte inicial da Banca (Arauto)...</em></p>
          </div>
        </div>`
    });

    return showdownState;
  }

  /**
   * Etapa 4.1: O Arauto envia o Flerte da Banca (provocação/blefe metafísico)
   */
  static async submitBancaFlirt(flirtText = "", tiebreakerChoice = "order") {
    const econ = this.getEconomy();
    const sd = econ.activeShowdown;
    if (!sd?.active) return;

    const text =
      flirtText.trim() ||
      "«Tem certeza de que sua alma suporta o peso dessa mão, mortal? Recue agora e poupe sua carne dos Estigmas...»";

    await this.updateEconomy({
      activeShowdown: {
        ...sd,
        stage: "player_decision",
        bancaFlirtText: text,
        tiebreakerChoice: sd.dominance === "tie" ? tiebreakerChoice : sd.dominance
      }
    });

    await ChatMessage.create({
      content: `
        <div class="fatum-chat-card fatum-chat-banca">
          <div class="fatum-chat-header">
            <span>🎩</span>
            <strong>O FLERTE DA BANCA</strong>
          </div>
          <div class="fatum-chat-body">
            <blockquote class="fatum-flirt-quote">${text}</blockquote>
            <p class="fatum-step-prompt">👉 <strong>${sd.actorName}</strong> deve decidir: <strong>Fold</strong> (Recuar), <strong>Call</strong> (Pagar para Ver) ou devolver um <strong>Flerte</strong> interpretando seu Arcano!</p>
          </div>
        </div>`
    });
  }

  /**
   * Etapa 4.2: O Jogador devolve um Flerte (interpretando o personagem / canalizando sua Epifania).
   * A Banca fica então OBRIGADA a escolher entre Fold ou Call (sem novos flertes).
   */
  static async submitPlayerFlirt(flirtText = "", channelEpiphany = true) {
    const econ = this.getEconomy();
    const sd = econ.activeShowdown;
    if (!sd?.active) return;

    const text =
      flirtText.trim() ||
      "«Vocês não passam de parasitas presos atrás do Véu. Paguem para ver o que o Livre-Arbítrio faz!»";

    await this.updateEconomy({
      activeShowdown: {
        ...sd,
        stage: "banca_response",
        playerFlirtText: text,
        playerFlirted: true,
        channeledEpiphany: Boolean(channelEpiphany)
      }
    });

    await ChatMessage.create({
      content: `
        <div class="fatum-chat-card fatum-chat-showdown">
          <div class="fatum-chat-header">
            <span>🔥</span>
            <strong>CONTRA-FLERTE DE ${sd.actorName.toUpperCase()}</strong>
          </div>
          <div class="fatum-chat-body">
            <blockquote class="fatum-wish-quote">${text}</blockquote>
            ${channelEpiphany ? `<p>✨ <em>Epifania canalizada no Flerte! Se vencer o Showdown, o Dom Ativo será ativado gratuitamente na cena!</em></p>` : ""}
            <p class="fatum-step-prompt">🎩 <strong>A Banca está contra a parede:</strong> Deve obrigatoriamente escolher entre <strong>Fold</strong> ou <strong>Call</strong>!</p>
          </div>
        </div>`
    });
  }

  /**
   * Etapa 4.3 / 5: Resolução do Showdown Cósmico
   * - "player_fold": Jogador recua da dobra; a realidade não muda e as fichas apostadas vão para a Reserva da Banca.
   * - "banca_fold": A Banca recua diante do Flerte do jogador; o desejo se realiza e as fichas voltam ao Saco!
   * - "call": Revelação das mãos (2 cartas do Jogador + 3 do Flop vs. 2 cartas da Banca + 3 do Flop):
   *    • Se Jogador vencer (ou empatar a mão): Desejo molda a realidade, fichas voltam ao Saco (+ Dom Ativo grátis se flertou).
   *    • Se Banca vencer: Desejo falha catastroficamente e TODAS as fichas apostadas viram ESTIGMAS na ficha do Arcano!
   */
  static async resolveCosmicShowdown(action = "call") {
    const econ = this.getEconomy();
    const sd = econ.activeShowdown;
    if (!sd?.active) return;

    const actor = sd.actorId ? game.actors.get(sd.actorId) : null;
    const chips = sd.drawnChips ?? [];
    const blackChips = chips.filter((c) => c === "black").length;
    const redChips = chips.filter((c) => c === "red").length;

    let outcome = "";
    let resultSummary = "";
    let playerEval = this.evaluateBestHand([...(sd.playerCards ?? []), ...(sd.communityCards ?? [])]);
    let bancaEval = this.evaluateBestHand([...(sd.bancaCards ?? []), ...(sd.communityCards ?? [])]);

    const effectiveDominance = sd.dominance === "tie" ? sd.tiebreakerChoice : sd.dominance;
    const flavorMatiz =
      effectiveDominance === "order"
        ? "temperado pela simetria gélida e precisão cirúrgica da Cúria Celeste (Ordem)"
        : "temperado pelo caos visceral, excesso e ruína súbita dos Círculos (Entropia)";

    if (action === "player_fold") {
      outcome = "player_fold";
      // Fichas apostadas vão para a Reserva da Banca
      await this.updateEconomy({
        bancaReserve: {
          black: econ.bancaReserve.black + blackChips,
          red: econ.bancaReserve.red + redChips
        }
      });
      resultSummary = `${sd.actorName} deu FOLD e recuou da dobra. A realidade permanece inalterada e as ${chips.length} ficha(s) apostada(s) foram recolhidas para a Reserva da Banca.`;
    } else if (action === "banca_fold") {
      outcome = "banca_fold";
      // Fichas apostadas retornam para o Saco do Livre-Arbítrio
      await this.addChipsToBag(chips);
      resultSummary = `A Banca recuou (FOLD) perante o Flerte de ${sd.actorName}! O desejo molda a realidade (${flavorMatiz}) e as ${chips.length} ficha(s) retornaram ao Saco do Livre-Arbítrio!`;
    } else {
      // CALL — Revelação e comparação das mãos de Poker (5 cartas: 2 Hole + 3 Flop)
      const cmp = this.compareEvaluations(playerEval, bancaEval);
      if (cmp >= 0) {
        outcome = "player_win";
        await this.addChipsToBag(chips);
        resultSummary = `VITÓRIA DO ARCANO (${playerEval.name} vs. ${bancaEval.name})! O desejo de ${sd.actorName} dobra a realidade exatamente como declarado, ${flavorMatiz}. As ${chips.length} ficha(s) retornaram ao Saco do Livre-Arbítrio${sd.channeledEpiphany ? " e seu Dom Ativo foi liberado gratuitamente na cena!" : "!"}`;
      } else {
        outcome = "banca_win";
        // Se a Banca vencer: TODAS as fichas apostadas ficam presas na ficha do personagem como Estigmas!
        if (actor) {
          const curBlack = Number(actor.system?.stigmas?.black) || 0;
          const curRed = Number(actor.system?.stigmas?.red) || 0;
          await actor.update({
            "system.stigmas.black": Math.min(10, curBlack + blackChips),
            "system.stigmas.red": Math.min(10, curRed + redChips)
          });
        }
        resultSummary = `A BANCA VENCEU (${bancaEval.name} supera ${playerEval.name})! O desejo falha de forma catastrófica e todas as ${chips.length} ficha(s) apostada(s) (⚫ +${blackChips} | 🔴 +${redChips}) cravaram-se na ficha de ${sd.actorName} como ESTIGMAS!`;
      }
    }

    const updatedShowdown = {
      ...sd,
      stage: "revealed",
      outcome,
      playerHandName: playerEval.name,
      bancaHandName: bancaEval.name,
      resultSummary
    };

    await this.updateEconomy({ activeShowdown: updatedShowdown });

    const isWin = outcome === "player_win" || outcome === "banca_fold";
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="fatum-chat-card fatum-chat-showdown ${isWin ? "win" : "lose"}">
          <div class="fatum-chat-header">
            <span>${isWin ? "🌟" : "💀"}</span>
            <strong>DESFECHO DO SHOWDOWN CÓSMICO</strong>
          </div>
          <div class="fatum-chat-body">
            <p>${resultSummary}</p>
            <div class="fatum-showdown-reveal-box">
              <div><strong>🧑 Mão de ${sd.actorName}:</strong> ${(sd.playerCards ?? []).map((c) => `[${c.shortLabel}]`).join(" ")} → <em>${playerEval.name}</em></div>
              <div><strong>🎩 Mão da Banca:</strong> ${(sd.bancaCards ?? []).map((c) => `[${c.shortLabel}]`).join(" ")} → <em>${bancaEval.name}</em></div>
              <div><strong>🃏 Flop Comunitário:</strong> ${(sd.communityCards ?? []).map((c) => `[${c.shortLabel}]`).join(" ")}</div>
            </div>
          </div>
        </div>`
    });

    return updatedShowdown;
  }

  static async clearShowdownTable() {
    let { deck, communityPile, discardPile } = this.getZones();
    if (communityPile && discardPile) {
      const ids = communityPile.cards.map((c) => c.id);
      if (ids.length > 0) {
        await communityPile.pass(discardPile, ids, {
          updateData: { face: 0 },
          chatNotification: false
        });
      }
    }
    await this.updateEconomy({
      activeShowdown: {
        active: false,
        stage: "idle",
        actorId: null,
        actorName: "",
        wish: "",
        drawnChips: [],
        playerCards: [],
        bancaCards: [],
        communityCards: [],
        bancaFlirtText: "",
        playerFlirtText: "",
        outcome: null,
        resultSummary: ""
      }
    });
  }
}
