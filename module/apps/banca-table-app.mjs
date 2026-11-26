import { SYSTEM_ID, FATUM_CONFIG } from "../config.mjs";
import { CardStateManager } from "../models/card-state.mjs";
import { FatumEngine } from "../helpers/fatum-engine.mjs";
import { FatumTestDialog } from "./test-dialog.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * A MESA DA BANCA — Baseada em github.com/diogolabs/fvtt-card-table
 * Janela central de manipulação do Baralho do Destino (52 cartas),
 * Saco do Livre-Arbítrio (Fichas Pretas e Vermelhas), Reserva da Banca,
 * Estrela de Sete Pontas de São Tomás de Aquino e Arena do Showdown Cósmico (Flop, Flerte, Fold, Call).
 */
export class BancaTableApp extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(options = {}) {
    super(options);
    this.activeSubTab = "showdown"; // "showdown" | "star" | "deck"
    this.selectedCardIds = new Set();
  }

  static DEFAULT_OPTIONS = {
    id: "fatum-banca-table-app",
    classes: ["fatum-fractum", "fvtt-card-table-app", "fatum-banca-app"],
    tag: "section",
    window: {
      title: "FATUM.BancaApp.Title",
      icon: "fa-solid fa-diamond",
      resizable: true,
      minimizable: true
    },
    position: {
      width: 1020,
      height: 720
    },
    actions: {
      switchSubTab: BancaTableApp.#onSwitchSubTab,
      bootstrapZones: BancaTableApp.#onBootstrapZones,
      prepareBlindBag: BancaTableApp.#onPrepareBlindBag,
      drawBlindChipToBanca: BancaTableApp.#onDrawBlindChipToBanca,
      bancaCobrancaToBag: BancaTableApp.#onBancaCobrancaToBag,
      adjustBagChip: BancaTableApp.#onAdjustBagChip,
      adjustBancaChip: BancaTableApp.#onAdjustBancaChip,
      adjustBaseFreeWill: BancaTableApp.#onAdjustBaseFreeWill,
      adjustActorStigma: BancaTableApp.#onAdjustActorStigma,
      triggerApocalypse: BancaTableApp.#onTriggerApocalypse,
      openQuickTest: BancaTableApp.#onOpenQuickTest,
      startShowdown: BancaTableApp.#onStartShowdown,
      submitBancaFlirt: BancaTableApp.#onSubmitBancaFlirt,
      submitPlayerFlirt: BancaTableApp.#onSubmitPlayerFlirt,
      showdownAction: BancaTableApp.#onShowdownAction,
      clearShowdown: BancaTableApp.#onClearShowdown,
      resetSessionShowdowns: BancaTableApp.#onResetSessionShowdowns,
      markStarAxis: BancaTableApp.#onMarkStarAxis,
      burnInversion: BancaTableApp.#onBurnInversion,
      shuffleDeck: BancaTableApp.#onShuffleDeck,
      recallDeck: BancaTableApp.#onRecallDeck,
      openStackSheet: BancaTableApp.#onOpenStackSheet,
      drawManualCard: BancaTableApp.#onDrawManualCard,
      playCardToTable: BancaTableApp.#onPlayCardToTable,
      discardCard: BancaTableApp.#onDiscardCard,
      returnToBottom: BancaTableApp.#onReturnToBottom
    }
  };

  static PARTS = {
    board: {
      template: `systems/${SYSTEM_ID}/templates/apps/banca-table.hbs`,
      scrollable: [".fvtt-card-table-container", ".fvtt-ct-battlefield", ".fvtt-ct-hand-dock"]
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const econ = FatumEngine.getEconomy();
    const zones = FatumEngine.getZones();
    const isGM = game.user.isGM;

    const formatDocCard = (card) => {
      const state = CardStateManager.getCardState(card);
      const summary = FatumEngine.formatCardSummary(card);
      return {
        ...summary,
        uuid: card.uuid,
        img: card.img,
        isFaceDown: card.face === null,
        boardRole: state.boardRole,
        playedBy: state.playedBy
      };
    };

    context.isGM = isGM;
    context.activeSubTab = this.activeSubTab;
    context.config = FATUM_CONFIG;
    context.economy = econ;

    // Lista de Arcanos do mundo para o Showdown / Cobrança / Inversão
    const arcanos = game.actors.filter((a) => a.type === "arcano");
    const defaultActor =
      game.user.character?.type === "arcano"
        ? game.user.character
        : arcanos.find((a) => a.isOwner) ?? arcanos[0] ?? null;

    context.arcanos = arcanos.map((a) => ({
      id: a.id,
      name: a.name,
      img: a.img,
      epiphanyName: a.system.epiphany.arcanaName,
      trouble: a.system.concept.trouble,
      showdownUsed: a.system.showdown.usedThisSession,
      stigmasBlack: a.system.stigmas.black,
      stigmasRed: a.system.stigmas.red,
      stigmasTotal: a.system.stigmas.total,
      isDefault: a.id === defaultActor?.id
    }));
    context.defaultActor = defaultActor;

    // Dados do Baralho do Destino (52 Cartas) e Descarte
    context.deck = zones.deck
      ? {
          id: zones.deck.id,
          name: zones.deck.name,
          availableCount: zones.deck.availableCards.length,
          totalCount: zones.deck.cards.size
        }
      : null;

    context.discard = zones.discardPile
      ? {
          id: zones.discardPile.id,
          name: zones.discardPile.name,
          count: zones.discardPile.cards.size,
          topCard: zones.discardPile.cards.contents.at(-1)
            ? formatDocCard(zones.discardPile.cards.contents.at(-1))
            : null,
          cards: [...zones.discardPile.cards.contents].map(formatDocCard)
        }
      : null;

    context.hand = zones.playerHand
      ? {
          id: zones.playerHand.id,
          name: zones.playerHand.name,
          cards: [...zones.playerHand.cards.contents].sort((a, b) => a.sort - b.sort).map(formatDocCard)
        }
      : null;

    // Estado detalhado do Showdown Cósmico Ativo
    const sd = econ.activeShowdown ?? { active: false, stage: "idle" };
    const isShowdownActorOwner =
      isGM || sd.userId === game.user.id || (sd.actorId && game.actors.get(sd.actorId)?.isOwner);
    const isRevealed = sd.stage === "revealed";

    const flopSlots = [
      { slot: 1, label: "FLOP 1", card: sd.communityCards?.[0] ?? null },
      { slot: 2, label: "FLOP 2", card: sd.communityCards?.[1] ?? null },
      { slot: 3, label: "FLOP 3", card: sd.communityCards?.[2] ?? null }
    ];

    const playerLiveEval =
      sd.active && sd.playerCards?.length
        ? FatumEngine.evaluateBestHand([...sd.playerCards, ...(sd.communityCards ?? [])]).name
        : "";
    const bancaLiveEval =
      sd.active && sd.bancaCards?.length
        ? FatumEngine.evaluateBestHand([...sd.bancaCards, ...(sd.communityCards ?? [])]).name
        : "";

    context.showdown = {
      ...sd,
      isShowdownActorOwner,
      isRevealed,
      canSeeBancaCards: isGM || isRevealed,
      canSeePlayerCards: isShowdownActorOwner || isRevealed,
      isFlirtBancaStage: sd.stage === "flirt_banca",
      isPlayerDecisionStage: sd.stage === "player_decision",
      isBancaResponseStage: sd.stage === "banca_response",
      flopSlots,
      playerLiveEval,
      bancaLiveEval,
      chipBadges: (sd.drawnChips ?? []).map((c, idx) => ({
        index: idx + 1,
        color: c,
        isBlack: c === "black",
        label: c === "black" ? "⚫ Ordem (Cúria)" : "🔴 Entropia (Círculos)"
      })),
      dominanceLabel:
        sd.dominance === "order"
          ? "⚫ Maioria Preta — Cúria Celeste (Ordem & Rigor)"
          : sd.dominance === "entropy"
            ? "🔴 Maioria Vermelha — Círculos do Inferno (Entropia & Caos)"
            : "⚖️ Empate de Cores — A Banca Escolhe a Intervenção",
      isWin: sd.outcome === "player_win" || sd.outcome === "banca_fold"
    };

    // Estrela de Sete Pontas de São Tomás de Aquino
    context.starAxes = FATUM_CONFIG.aquinasStar.map((ax) => ({
      ...ax,
      marked: Boolean(econ.starPoints?.[ax.key])
    }));

    return context;
  }

  /* ======================================================================== */
  /*  ACTION HANDLERS DA MESA DA BANCA                                        */
  /* ======================================================================== */

  static async #onSwitchSubTab(event, target) {
    const tab = target.dataset.tab;
    if (!tab) return;
    this.activeSubTab = tab;
    await this.render();
  }

  static async #onBootstrapZones() {
    await FatumEngine.bootstrapWorldZones({ notify: true });
    await this.render();
  }

  static async #onPrepareBlindBag() {
    if (!game.user.isGM) {
      ui.notifications.warn("Apenas o Arauto (GM) pode preparar o Saco do Livre-Arbítrio às cegas.");
      return;
    }
    const input = this.element.querySelector("[name='blindBagPlayerCount']");
    const count = input ? Number(input.value) : null;
    await FatumEngine.prepareSessionBlindBag({ playerCount: count, resetBanca: true });
    await this.render();
  }

  static async #onDrawBlindChipToBanca() {
    await FatumEngine.spendChipFromBagToBanca({
      reason: "Resistência / Dom Ativo / Carteirada",
      actorName: game.user.character?.name || game.user.name
    });
    await this.render();
  }

  static async #onBancaCobrancaToBag(event, target) {
    if (!game.user.isGM) return;
    const select = this.element.querySelector("[name='cobrancaActorId']");
    const actor = select?.value ? game.actors.get(select.value) : null;
    const color = target.dataset.color || "any";
    const trouble = actor?.system?.concept?.trouble || "O Problemão do Conceito entra em cena!";
    await FatumEngine.spendChipFromBancaToBag({
      preferredColor: color,
      reason: "A Cobrança (Problemão em Cena)",
      actorName: actor?.name || "",
      detail: `Problemão Acionado: "${trouble}"`
    });
    await this.render();
  }

  static async #onAdjustBagChip(event, target) {
    if (!game.user.isGM) return;
    const color = target.dataset.color || "black";
    const op = target.dataset.op || "add";
    const econ = FatumEngine.getEconomy();
    const bag = [...econ.freeWillBag];
    if (op === "add") {
      bag.push(color);
    } else {
      const idx = bag.indexOf(color);
      if (idx !== -1) bag.splice(idx, 1);
    }
    await FatumEngine.updateEconomy({ freeWillBag: bag });
    await this.render();
  }

  static async #onAdjustBancaChip(event, target) {
    if (!game.user.isGM) return;
    const color = target.dataset.color || "black";
    const delta = Number(target.dataset.delta ?? 1);
    const econ = FatumEngine.getEconomy();
    const nextVal = Math.max(0, (econ.bancaReserve[color] || 0) + delta);
    await FatumEngine.updateEconomy({
      bancaReserve: {
        ...econ.bancaReserve,
        [color]: nextVal
      }
    });
    await this.render();
  }

  static async #onAdjustBaseFreeWill(event, target) {
    if (!game.user.isGM) return;
    const delta = Number(target.dataset.delta ?? 1);
    const econ = FatumEngine.getEconomy();
    const nextBonus = Math.max(0, (econ.baseBonus || 0) + delta);
    const bag = [...econ.freeWillBag];
    if (delta > 0) {
      bag.push(Math.random() < 0.5 ? "black" : "red");
    } else if (delta < 0 && bag.length > 0) {
      bag.pop();
    }
    await FatumEngine.updateEconomy({
      baseBonus: nextBonus,
      freeWillBag: bag
    });
    await this.render();
  }

  static async #onAdjustActorStigma(event, target) {
    const actorId = target.dataset.actorId;
    const color = target.dataset.color || "black";
    const delta = Number(target.dataset.delta ?? 1);
    const actor = game.actors.get(actorId);
    if (!actor || (!game.user.isGM && !actor.isOwner)) return;
    const current = Number(actor.system?.stigmas?.[color]) || 0;
    const nextVal = Math.min(10, Math.max(0, current + delta));
    await actor.update({ [`system.stigmas.${color}`]: nextVal });
    await this.render();
  }

  static async #onTriggerApocalypse() {
    if (!game.user.isGM) return;
    const { deck } = FatumEngine.getZones();
    await FatumEngine.triggerApocalypseClock(deck);
    await this.render();
  }

  static async #onOpenQuickTest() {
    const arcanos = game.actors.filter((a) => a.type === "arcano");
    const actor = game.user.character ?? arcanos.find((a) => a.isOwner) ?? arcanos[0] ?? null;
    new FatumTestDialog({ actor }).render({ force: true });
  }

  static async #onStartShowdown() {
    const actorSelect = this.element.querySelector("[name='showdownActorId']");
    const wishInput = this.element.querySelector("[name='showdownWish']");
    const degreeSelect = this.element.querySelector("[name='showdownDegree']");

    const actorId = actorSelect?.value;
    const actor = actorId ? game.actors.get(actorId) : game.user.character;
    const wish = wishInput?.value?.trim() || "Dobrar as leis da realidade!";
    const degree = Number(degreeSelect?.value ?? 1);

    await FatumEngine.initiateCosmicShowdown({
      actor,
      wish,
      degree
    });
    await this.render();
  }

  static async #onSubmitBancaFlirt() {
    if (!game.user.isGM) return;
    const input = this.element.querySelector("[name='bancaFlirtInput']");
    const tieSelect = this.element.querySelector("[name='bancaTiebreaker']");
    await FatumEngine.submitBancaFlirt(input?.value || "", tieSelect?.value || "order");
    await this.render();
  }

  static async #onSubmitPlayerFlirt() {
    const input = this.element.querySelector("[name='playerFlirtInput']");
    const epCheck = this.element.querySelector("[name='channelEpiphanyOnFlirt']");
    await FatumEngine.submitPlayerFlirt(input?.value || "", epCheck ? epCheck.checked : true);
    await this.render();
  }

  static async #onShowdownAction(event, target) {
    const action = target.dataset.showdownAction || "call";
    await FatumEngine.resolveCosmicShowdown(action);
    await this.render();
  }

  static async #onClearShowdown() {
    await FatumEngine.clearShowdownTable();
    await this.render();
  }

  static async #onResetSessionShowdowns() {
    if (!game.user.isGM) return;
    for (const actor of game.actors.filter((a) => a.type === "arcano")) {
      await actor.update({
        "system.showdown.usedThisSession": false,
        "system.epiphany.activeUsedInScene": 0
      });
    }
    ui.notifications.info("Limite de Showdown Cósmico (1x/sessão) e contadores de cena resetados para todos os Arcanos!");
    await this.render();
  }

  static async #onMarkStarAxis(event, target) {
    const axisIndex = Number(target.dataset.axis ?? 1);
    const polarity = target.dataset.polarity || "vice";
    const select = this.element.querySelector("[name='starActorId']");
    const actor = select?.value ? game.actors.get(select.value) : game.user.character;
    await FatumEngine.triggerAquinasStarAxis({
      axisIndex,
      polarity,
      actor
    });
    await this.render();
  }

  static async #onBurnInversion(event, target) {
    if (!game.user.isGM) return;
    const mode = target.dataset.mode || "angelic";
    const select = this.element.querySelector("[name='cobrancaActorId']");
    const actor = select?.value ? game.actors.get(select.value) : game.actors.find((a) => a.type === "arcano");
    await FatumEngine.burnBancaForInversion(actor, mode);
    await this.render();
  }

  static async #onShuffleDeck() {
    const { deck } = FatumEngine.getZones();
    if (!deck) return;
    await deck.shuffle({ chatNotification: true });
    await this.render();
  }

  static async #onRecallDeck() {
    if (!game.user.isGM) return;
    const { deck } = FatumEngine.getZones();
    if (!deck) return;
    await deck.recall({ chatNotification: true });
    await deck.shuffle({ chatNotification: false });
    await this.render();
  }

  static async #onOpenStackSheet(event, target) {
    const stackId = target.dataset.stackId;
    const stack = game.cards.get(stackId);
    stack?.sheet?.render(true);
  }

  static async #onDrawManualCard(event, target) {
    let { deck, playerHand } = FatumEngine.getZones();
    if (!deck) {
      const setup = await FatumEngine.bootstrapWorldZones();
      deck = setup.deck;
    }
    if (!playerHand) {
      playerHand = await FatumEngine.ensureUserPrivateHand(game.user);
    }
    if (!playerHand) return;
    const count = Number(target.dataset.count ?? 1);
    if (deck.availableCards.length < count) {
      await FatumEngine.triggerApocalypseClock(deck);
    }
    await playerHand.draw(deck, count, {
      how: CONST.CARD_DRAW_MODES.TOP,
      updateData: { face: 0 }
    });
    await this.render();
  }

  static async #onPlayCardToTable(event, target) {
    const { playerHand, communityPile } = FatumEngine.getZones();
    const cardId = target.closest("[data-card-id]")?.dataset.cardId;
    if (!playerHand || !communityPile || !cardId) return;
    await playerHand.pass(communityPile, [cardId], {
      updateData: {
        face: 0,
        [`flags.${SYSTEM_ID}.state.boardRole`]: "showdown",
        [`flags.${SYSTEM_ID}.state.playedBy`]: game.user.name
      }
    });
    await this.render();
  }

  static async #onDiscardCard(event, target) {
    const { playerHand, discardPile } = FatumEngine.getZones();
    const cardId = target.closest("[data-card-id]")?.dataset.cardId;
    if (!playerHand || !discardPile || !cardId) return;
    await playerHand.pass(discardPile, [cardId], {
      updateData: { face: 0 }
    });
    await this.render();
  }

  static async #onReturnToBottom(event, target) {
    const { deck, playerHand } = FatumEngine.getZones();
    const cardId = target.closest("[data-card-id]")?.dataset.cardId;
    if (!deck || !playerHand || !cardId) return;
    await playerHand.pass(deck, [cardId], {
      updateData: { face: 0 },
      chatNotification: false
    });
    const available = [...deck.availableCards].sort((a, b) => a.sort - b.sort);
    const maxSort = available.length ? available[available.length - 1].sort : 0;
    await deck.updateEmbeddedDocuments("Card", [{ _id: cardId, sort: maxSort + 100 }]);
    ui.notifications.info("Carta devolvida para o fundo do Baralho do Destino.");
    await this.render();
  }
}
