import { SYSTEM_ID, FATUM_CONFIG } from "../config.mjs";

const { api, sheets } = foundry.applications;

export class FatumItemSheet extends api.HandlebarsApplicationMixin(sheets.ItemSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["fatum-fractum", "sheet", "item"],
    position: {
      width: 520,
      height: 460
    },
    window: {
      resizable: true
    },
    form: {
      submitOnChange: true
    }
  };

  static PARTS = {
    sheet: {
      template: `systems/${SYSTEM_ID}/templates/item/item-sheet.hbs`
    }
  };

  async _prepareContext(options) {
    return {
      item: this.document,
      system: this.document.system,
      config: FATUM_CONFIG,
      editable: this.isEditable
    };
  }
}
