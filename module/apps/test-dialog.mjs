import { SYSTEM_ID, FATUM_CONFIG } from "../config.mjs";
import { FatumEngine } from "../helpers/fatum-engine.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Diálogo de Resolução de Teste de Fatum Fractum (Caos das Cartas vs. Controle da Especialização)
 */
export class FatumTestDialog extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor({ actor = null, attributeKey = "physical", specializationId = null, difficulty = 2 } = {}, options = {}) {
    super(options);
    this.actor = actor;
    this.attributeKey = attributeKey;
    this.specializationId = specializationId;
    this.difficulty = difficulty;
    this.tacticalAdvantage = 0;
  }

  static DEFAULT_OPTIONS = {
    id: "fatum-test-dialog",
    classes: ["fatum-fractum", "fatum-test-dialog-app"],
    tag: "section",
    window: {
      title: "FATUM.TestDialog.Title",
      icon: "fa-solid fa-club",
      resizable: false
    },
    position: {
      width: 500,
      height: "auto"
    },
    actions: {
      executeTest: FatumTestDialog.#onExecuteTest
    }
  };

  static PARTS = {
    form: {
      template: `systems/${SYSTEM_ID}/templates/apps/test-dialog.hbs`
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actor = this.actor;
    const specs = actor
      ? actor.items
          .filter((i) => i.type === "specialization")
          .map((i) => ({
            id: i.id,
            name: i.name,
            rank: i.system.rank,
            rankLabel: FATUM_CONFIG.specializationRanks[i.system.rank]?.label ?? "Ignorante",
            bonus: i.system.rank,
            focus:
              i.system.rank === 3
                ? i.system.masterFocus
                : i.system.rank === 2
                  ? i.system.specialistFocus
                  : "",
            selected: i.id === this.specializationId
          }))
      : [];

    const attributesList = Object.values(FATUM_CONFIG.attributes).map((attr) => {
      const score = actor?.system?.attributes?.[attr.key]?.value ?? 2;
      return {
        ...attr,
        score,
        scaleLabel: FATUM_CONFIG.attributeScale[score]?.label ?? "Comum",
        selected: attr.key === this.attributeKey
      };
    });

    const difficultiesList = Object.values(FATUM_CONFIG.difficulties).map((d) => ({
      ...d,
      selected: d.value === Number(this.difficulty)
    }));

    const zones = FatumEngine.getZones();

    context.actor = actor;
    context.attributesList = attributesList;
    context.specializations = specs;
    context.difficultiesList = difficultiesList;
    context.tacticalAdvantage = this.tacticalAdvantage;
    context.deckRemaining = zones.deck?.availableCards.length ?? 52;
    return context;
  }

  static async #onExecuteTest() {
    const attrSelect = this.element.querySelector("[name='attributeKey']");
    const specSelect = this.element.querySelector("[name='specializationId']");
    const customBonusInput = this.element.querySelector("[name='customSpecBonus']");
    const diffSelect = this.element.querySelector("[name='difficulty']");
    const advInput = this.element.querySelector("[name='tacticalAdvantage']");
    const labelInput = this.element.querySelector("[name='actionLabel']");

    const attributeKey = attrSelect?.value || this.attributeKey;
    const specializationId = specSelect?.value || null;
    const customSpecBonus = Number(customBonusInput?.value ?? 0);
    const difficulty = Number(diffSelect?.value ?? 2);
    const tacticalAdvantage = Number(advInput?.value ?? 0);
    const label = labelInput?.value?.trim() || "";

    await FatumEngine.performSkillTest({
      actor: this.actor,
      attributeKey,
      specializationId,
      customSpecBonus,
      difficulty,
      tacticalAdvantage,
      label
    });

    await this.close();
  }
}
