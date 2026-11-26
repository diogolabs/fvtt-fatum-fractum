import { FATUM_CONFIG } from "../config.mjs";

const fields = foundry.data.fields;

/**
 * Especialização (O Funil: 0 Ignorante, 1 Treinado [+1], e lista dinâmica de Focos de Especialista [+2] e Mestre [+3])
 * Pode ser utilizada com qualquer Naipe (Atributo).
 */
export class FatumSpecializationData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      areaKey: new fields.StringField({ initial: "luta" }),
      trained: new fields.BooleanField({ initial: false }),
      rank: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0, max: 3 }),
      focuses: new fields.ArrayField(
        new fields.SchemaField({
          id: new fields.StringField({ required: true, initial: () => foundry.utils.randomID(8) }),
          name: new fields.StringField({ initial: "" }),
          tier: new fields.StringField({
            initial: "specialist",
            choices: ["specialist", "master"]
          })
        }),
        { initial: [] }
      ),
      description: new fields.HTMLField({ initial: "" })
    };
  }

  prepareDerivedData() {
    const isTrained = Boolean(this.trained || this.rank >= 1);
    const focusesList = Array.isArray(this.focuses) ? this.focuses : [];
    const hasSpecialist = focusesList.some((f) => f.tier === "specialist");
    const hasMaster = focusesList.some((f) => f.tier === "master");

    // Pontos gastos neste grupo de especialização (Custo 1 para 1: Treinado = 1, cada foco adquirido = +1 ponto)
    this.pointsSpent = (isTrained ? 1 : 0) + focusesList.length;

    // Maior grau disponível nesta especialização
    if (hasMaster) {
      this.highestBonus = 3;
      this.rankLabel = FATUM_CONFIG.specializationRanks[3].label;
    } else if (hasSpecialist) {
      this.highestBonus = 2;
      this.rankLabel = FATUM_CONFIG.specializationRanks[2].label;
    } else if (isTrained) {
      this.highestBonus = 1;
      this.rankLabel = FATUM_CONFIG.specializationRanks[1].label;
    } else {
      this.highestBonus = 0;
      this.rankLabel = FATUM_CONFIG.specializationRanks[0].label;
    }
    this.autoSuccesses = this.highestBonus;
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
