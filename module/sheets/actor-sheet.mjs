import { SYSTEM_ID, FATUM_CONFIG } from "../config.mjs";
import { FatumEngine } from "../helpers/fatum-engine.mjs";
import { FatumTestDialog } from "../apps/test-dialog.mjs";

const { api, sheets } = foundry.applications;
const TextEditor = foundry.applications.ux?.TextEditor?.implementation ?? globalThis.TextEditor;

/**
 * Ficha de Personagem (Arcano e NPC) de Fatum Fractum em ApplicationV2 (v13 & v14)
 */
export class FatumActorSheet extends api.HandlebarsApplicationMixin(sheets.ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["fatum-fractum", "sheet", "actor"],
    position: {
      width: 860,
      height: 780
    },
    window: {
      resizable: true
    },
    form: {
      submitOnChange: true
    },
    actions: {
      editImage: FatumActorSheet.#onEditImage,
      switchTab: FatumActorSheet.#onSwitchTab,
      openBancaTable: FatumActorSheet.#onOpenBancaTable,
      testAttribute: FatumActorSheet.#onTestAttribute,
      testSpecialization: FatumActorSheet.#onTestSpecialization,
      seedSpecializations: FatumActorSheet.#onSeedSpecializations,
      createItem: FatumActorSheet.#onCreateItem,
      editItem: FatumActorSheet.#onEditItem,
      deleteItem: FatumActorSheet.#onDeleteItem,
      chatItem: FatumActorSheet.#onChatItem,
      drawThreeEpiphanies: FatumActorSheet.#onDrawThreeEpiphanies,
      selectEpiphanyChoice: FatumActorSheet.#onSelectEpiphanyChoice,
      activateEpiphanyGift: FatumActorSheet.#onActivateEpiphanyGift,
      clearInversion: FatumActorSheet.#onClearInversion,
      triggerCarteirada: FatumActorSheet.#onTriggerCarteirada,
      triggerCobranca: FatumActorSheet.#onTriggerCobranca,
      resistViceVirtue: FatumActorSheet.#onResistViceVirtue,
      sufferViceVirtue: FatumActorSheet.#onSufferViceVirtue,
      expurgateStigma: FatumActorSheet.#onExpurgateStigma,
      openShowdownFromSheet: FatumActorSheet.#onOpenShowdownFromSheet
    }
  };

  static PARTS = {
    arcano: {
      template: `systems/${SYSTEM_ID}/templates/actor/arcano-sheet.hbs`,
      scrollable: [".fatum-sheet-body"]
    },
    npc: {
      template: `systems/${SYSTEM_ID}/templates/actor/npc-sheet.hbs`,
      scrollable: [".fatum-sheet-body"]
    }
  };

  #activeTab = "main";

  _configureRenderOptions(options) {
    super._configureRenderOptions(options);
    if (this.document.type === "npc") {
      options.parts = ["npc"];
    } else {
      options.parts = ["arcano"];
    }
  }

  _onRender(context, options) {
    super._onRender(context, options);

    // Edição inline de nível de Especialização (0-3) e focos diretamente na tabela da ficha
    this.element.querySelectorAll("[data-item-field]").forEach((el) => {
      el.addEventListener("change", async (ev) => {
        ev.stopPropagation();
        const row = ev.currentTarget.closest("[data-item-id]");
        const item = this.actor.items.get(row?.dataset?.itemId);
        if (!item) return;
        const field = ev.currentTarget.dataset.itemField;
        const value =
          ev.currentTarget.type === "checkbox"
            ? ev.currentTarget.checked
            : ev.currentTarget.dataset.dtype === "Number"
              ? Number(ev.currentTarget.value) || 0
              : ev.currentTarget.value;
        await item.update({ [field]: value });
      });
    });

    // Seleção direta do Arcano Maior no dropdown da Epifania
    const epSelect = this.element.querySelector("[data-epiphany-select]");
    if (epSelect) {
      epSelect.addEventListener("change", async (ev) => {
        await this.actor.selectEpiphany(ev.currentTarget.value);
      });
    }
  }

  async _prepareContext(options) {
    const actor = this.actor;
    const isGM = game.user.isGM;
    const econ = FatumEngine.getEconomy();

    const specializations = [];
    const equipments = [];
    const stigmaItems = [];

    for (const item of actor.items) {
      if (item.type === "specialization") specializations.push(item);
      else if (item.type === "equipment") equipments.push(item);
      else if (item.type === "stigma") stigmaItems.push(item);
    }

    specializations.sort((a, b) => a.name.localeCompare(b.name));
    equipments.sort((a, b) => a.name.localeCompare(b.name));

    const attributesList = Object.entries(FATUM_CONFIG.attributes).map(([key, cfg]) => {
      const attrData = actor.system.attributes?.[key] ?? { value: 1 };
      const scale = FATUM_CONFIG.attributeScale[attrData.value] ?? FATUM_CONFIG.attributeScale[1];
      return {
        key,
        ...cfg,
        value: attrData.value,
        scaleLabel: scale.label,
        scaleDescription: scale.description
      };
    });

    // Eixos da Estrela de Sete Pontas
    const starAxes = FATUM_CONFIG.aquinasStar.map((ax) => ({
      ...ax,
      marked: Boolean(econ.starPoints?.[ax.key] || actor.system.morality?.starPoints?.[ax.key]),
      isMyVice: Number(actor.system.morality?.viceAxis) === ax.index,
      isMyVirtue: Number(actor.system.morality?.virtueAxis) === ax.index
    }));

    // Opções sorteadas de Epifania (Passo 5)
    const drawnChoicesKeys = actor.system.epiphany?.drawnChoices ?? [];
    const drawnEpiphanyChoices = drawnChoicesKeys
      .map((k) => FATUM_CONFIG.epiphanies.find((e) => e.key === k))
      .filter(Boolean);

    // Barra visual de 10 Estigmas
    const stigmaSlots = [];
    const blackCount = Number(actor.system.stigmas?.black) || 0;
    const redCount = Number(actor.system.stigmas?.red) || 0;
    for (let i = 1; i <= 10; i++) {
      let slotType = "empty";
      if (i <= blackCount) slotType = "black";
      else if (i <= blackCount + redCount) slotType = "red";
      stigmaSlots.push({
        index: i,
        slotType,
        isApocalypseSlot: i === 10
      });
    }

    const enrichedBiography = actor.system.biography
      ? await TextEditor.enrichHTML(actor.system.biography, {
          secrets: actor.isOwner,
          relativeTo: actor
        })
      : "";

    const enrichedNotes = actor.system.notes
      ? await TextEditor.enrichHTML(actor.system.notes, {
          secrets: actor.isOwner,
          relativeTo: actor
        })
      : "";

    return {
      actor,
      system: actor.system,
      config: FATUM_CONFIG,
      economy: econ,
      editable: this.isEditable,
      owner: actor.isOwner,
      isGM,
      activeTab: this.#activeTab,
      attributesList,
      specializations,
      equipments,
      stigmaItems,
      starAxes,
      drawnEpiphanyChoices,
      stigmaSlots,
      enrichedBiography,
      enrichedNotes
    };
  }

  /* ======================================================================== */
  /*  ACTION HANDLERS DA FICHA                                                */
  /* ======================================================================== */

  static async #onEditImage(event, target) {
    const attr = target.dataset.edit || "img";
    const current = foundry.utils.getProperty(this.document, attr);
    const fp = new foundry.applications.apps.FilePicker.implementation({
      type: "image",
      current,
      callback: (path) => this.document.update({ [attr]: path })
    });
    return fp.browse();
  }

  static #onSwitchTab(event, target) {
    const tab = target.dataset.tab;
    if (!tab) return;
    this.#activeTab = tab;
    this.render();
  }

  static #onOpenBancaTable() {
    globalThis.fatumFractum?.openBancaTable();
  }

  static #onTestAttribute(event, target) {
    const attributeKey = target.dataset.attribute || "physical";
    new FatumTestDialog({
      actor: this.actor,
      attributeKey
    }).render({ force: true });
  }

  static #onTestSpecialization(event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset?.itemId;
    const item = this.actor.items.get(itemId);
    const attributeKey = item?.system?.defaultAttribute || "physical";
    new FatumTestDialog({
      actor: this.actor,
      attributeKey,
      specializationId: itemId
    }).render({ force: true });
  }

  static async #onSeedSpecializations() {
    await this.actor.seedCoreSpecializations();
  }

  static async #onCreateItem(event, target) {
    const type = target.dataset.type || "specialization";
    const nameMap = {
      specialization: "Nova Especialização",
      equipment: "Novo Equipamento / Relíquia",
      stigma: "Novo Estigma Narrativo"
    };
    const created = await this.actor.createEmbeddedDocuments("Item", [
      {
        name: nameMap[type] || "Novo Item",
        type
      }
    ]);
    created[0]?.sheet?.render(true);
  }

  static #onEditItem(event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset?.itemId;
    const item = this.actor.items.get(itemId);
    item?.sheet?.render(true);
  }

  static async #onDeleteItem(event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset?.itemId;
    const item = this.actor.items.get(itemId);
    await item?.delete();
  }

  static async #onChatItem(event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset?.itemId;
    const item = this.actor.items.get(itemId);
    await item?.sendToChat();
  }

  static async #onDrawThreeEpiphanies() {
    await this.actor.drawThreeTarotEpiphanies();
  }

  static async #onSelectEpiphanyChoice(event, target) {
    const key = target.dataset.key;
    if (!key) return;
    await this.actor.selectEpiphany(key);
  }

  static async #onActivateEpiphanyGift(event, target) {
    const free = target.dataset.free === "true";
    await this.actor.activateEpiphanyGift({ freeFromShowdown: free });
  }

  static async #onClearInversion() {
    await this.actor.update({ "system.epiphany.inversionState": "none" });
  }

  static async #onTriggerCarteirada() {
    const concept = this.actor.system.concept;
    await FatumEngine.spendChipFromBagToBanca({
      reason: `A Carteirada (${concept.identity || "Conceito"} — ${concept.access || "Acesso"})`,
      actorName: this.actor.name
    });
  }

  static async #onTriggerCobranca() {
    if (!game.user.isGM) {
      ui.notifications.warn("Apenas o Arauto (GM) pode acionar A Cobrança do Problemão.");
      return;
    }
    const trouble = this.actor.system.concept.trouble || "O Problemão entra em cena!";
    await FatumEngine.spendChipFromBancaToBag({
      reason: "A Cobrança (Problemão do Conceito)",
      actorName: this.actor.name,
      detail: `Problemão Acionado: "${trouble}"`
    });
  }

  static async #onResistViceVirtue(event, target) {
    const label = target.dataset.trait || "Isca Moral";
    await FatumEngine.spendChipFromBagToBanca({
      reason: `Resistência à Isca (${label})`,
      actorName: this.actor.name
    });
  }

  static async #onSufferViceVirtue(event, target) {
    const polarity = target.dataset.polarity || "vice";
    const axisIndex =
      polarity === "vice"
        ? Number(this.actor.system.morality.viceAxis) || 1
        : Number(this.actor.system.morality.virtueAxis) || 1;
    await FatumEngine.triggerAquinasStarAxis({
      axisIndex,
      polarity,
      actor: this.actor,
      personalMatch: true
    });
  }

  static async #onExpurgateStigma(event, target) {
    const color = target.dataset.color || "black";
    await this.actor.expurgateStigma(color);
  }

  static #onOpenShowdownFromSheet() {
    const app = globalThis.fatumFractum?.openBancaTable();
    if (app) {
      app.activeSubTab = "showdown";
      app.render();
    }
  }
}
