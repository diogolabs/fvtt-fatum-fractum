import { SYSTEM_ID, FATUM_CONFIG } from "../config.mjs";
import { FatumEngine } from "../helpers/fatum-engine.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Diálogo de Resolução de Teste de Fatum Fractum (Caos das Cartas vs. Controle da Especialização)
 * Toda Especialização ou Foco (Especialista/Mestre) pode ser combinada com qualquer Naipe (Atributo).
 */
export class FatumTestDialog extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(
    { actor = null, attributeKey = "physical", specializationId = null, focusId = null, difficulty = 2 } = {},
    options = {}
  ) {
    super(options);
    this.actor = actor;
    this.attributeKey = attributeKey;
    this.specializationId = specializationId;
    this.focusId = focusId;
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
      width: 520,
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

    // Monta as opções do Funil de Especialização (Treinado +1 e cada Foco de Especialista +2 ou Mestre +3)
    const specChoices = [];
    if (actor) {
      const specItems = actor.items
        .filter((i) => i.type === "specialization")
        .sort((a, b) => a.name.localeCompare(b.name));

      for (const item of specItems) {
        const isTrained = Boolean(item.system.trained || item.system.rank >= 1);
        const focuses = Array.isArray(item.system.focuses) ? item.system.focuses : [];

        if (isTrained || item.id === this.specializationId) {
          const val = `${item.id}::base`;
          const isSelected = item.id === this.specializationId && !this.focusId;
          specChoices.push({
            value: val,
            label: `${item.name} — ${isTrained ? "1 - Treinado (+1 Sucesso Automático)" : "0 - Ignorante (+0)"}`,
            selected: isSelected
          });
        }

        for (const foc of focuses) {
          const isMaster = foc.tier === "master";
          const val = `${item.id}::${foc.id}`;
          const isSelected = item.id === this.specializationId && this.focusId === foc.id;
          specChoices.push({
            value: val,
            label: `${item.name} ▸ ${foc.name || (isMaster ? "Foco Mestre" : "Foco Especialista")} — ${isMaster ? "3 - Mestre (+3 Sucessos Automáticos)" : "2 - Especialista (+2 Sucessos Automáticos)"}`,
            selected: isSelected
          });
        }
      }
    }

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
    context.specChoices = specChoices;
    context.difficultiesList = difficultiesList;
    context.tacticalAdvantage = this.tacticalAdvantage;
    context.deckRemaining = zones.deck?.availableCards.length ?? 52;
    return context;
  }

  static async #onExecuteTest() {
    const attrSelect = this.element.querySelector("[name='attributeKey']");
    const specSelect = this.element.querySelector("[name='specChoice']");
    const diffSelect = this.element.querySelector("[name='difficulty']");
    const advInput = this.element.querySelector("[name='tacticalAdvantage']");
    const labelInput = this.element.querySelector("[name='actionLabel']");

    const attributeKey = attrSelect?.value || this.attributeKey;
    const rawSpec = specSelect?.value || "";
    let specializationId = null;
    let focusId = null;

    if (rawSpec.includes("::")) {
      const [sId, fId] = rawSpec.split("::");
      specializationId = sId || null;
      focusId = fId && fId !== "base" ? fId : null;
    }

    const difficulty = Number(diffSelect?.value ?? 2);
    const tacticalAdvantage = Number(advInput?.value ?? 0);
    const label = labelInput?.value?.trim() || "";

    await FatumEngine.performSkillTest({
      actor: this.actor,
      attributeKey,
      specializationId,
      focusId,
      difficulty,
      tacticalAdvantage,
      label
    });

    await this.close();
  }
}
