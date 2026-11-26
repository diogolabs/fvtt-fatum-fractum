import { FATUM_CONFIG } from "../config.mjs";

const fields = foundry.data.fields;

/**
 * Especialização (O Funil: 0 Ignorante, 1 Treinado [+1], 2 Especialista [+2], 3 Mestre [+3])
 */
export class FatumSpecializationData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      areaKey: new fields.StringField({ initial: "luta" }),
      defaultAttribute: new fields.StringField({
        initial: "physical",
        choices: ["physical", "social", "mental", "spiritual"]
      }),
      rank: new fields.NumberField({ required: true, integer: true, initial: 1, min: 0, max: 3 }),
      specialistFocus: new fields.StringField({ initial: "" }),
      masterFocus: new fields.StringField({ initial: "" }),
      description: new fields.HTMLField({ initial: "" })
    };
  }

  prepareDerivedData() {
    const rankCfg = FATUM_CONFIG.specializationRanks[this.rank] ?? FATUM_CONFIG.specializationRanks[0];
    this.rankLabel = rankCfg.label;
    this.autoSuccesses = rankCfg.bonus;
    const attrCfg = FATUM_CONFIG.attributes[this.defaultAttribute] ?? FATUM_CONFIG.attributes.physical;
    this.attributeLabel = attrCfg.suitLabel;
    this.suitSymbol = attrCfg.symbol;
  }
}

/**
 * Epifania como Item (caso o jogador também deseje arrastar/guardar cartas de Arcanos Maiores)
 */
export class FatumEpiphanyData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      arcanaNumber: new fields.StringField({ initial: "0" }),
      arcanaKey: new fields.StringField({ initial: "0-louco" }),
      passiveGift: new fields.StringField({ initial: "" }),
      activeGift: new fields.StringField({ initial: "" }),
      angelicInversion: new fields.StringField({ initial: "" }),
      demonicInversion: new fields.StringField({ initial: "" }),
      description: new fields.HTMLField({ initial: "" })
    };
  }
}

/**
 * Equipamento, Relíquia ou Ferramenta Noir
 */
export class FatumEquipmentData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      category: new fields.StringField({
        initial: "arma",
        choices: ["arma", "ferramenta", "reliquia", "pista", "veiculo"]
      }),
      quantity: new fields.NumberField({ required: true, integer: true, initial: 1, min: 0 }),
      equipped: new fields.BooleanField({ initial: true }),
      associatedAttribute: new fields.StringField({
        initial: "physical",
        choices: ["physical", "social", "mental", "spiritual"]
      }),
      damageOrEffect: new fields.StringField({ initial: "" }),
      description: new fields.HTMLField({ initial: "" })
    };
  }
}

/**
 * Estigma Individual (Marca física/espiritual específica da Cúria ou dos Círculos)
 */
export class FatumStigmaData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      color: new fields.StringField({
        initial: "black",
        choices: ["black", "red"]
      }),
      origin: new fields.StringField({ initial: "Showdown Cósmico Perdido" }),
      manifestation: new fields.StringField({ initial: "" }),
      expurgated: new fields.BooleanField({ initial: false }),
      description: new fields.HTMLField({ initial: "" })
    };
  }
}
