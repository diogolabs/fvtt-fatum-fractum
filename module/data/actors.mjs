import { FATUM_CONFIG } from "../config.mjs";

const fields = foundry.data.fields;

function makeAttributeField(suitKey, oppositeSuitKey) {
  return new fields.SchemaField({
    value: new fields.NumberField({ required: true, integer: true, initial: 1, min: 1, max: 5 }),
    suit: new fields.StringField({ required: true, initial: suitKey }),
    oppositeSuit: new fields.StringField({ required: true, initial: oppositeSuitKey })
  });
}

/**
 * DataModel para Personagem Jogador (Arcano) em Fatum Fractum
 */
export class FatumArcanoData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      // Passo 1: Atributos (A Mão Inicial: 1 Frágil a 5 Incrível; +6 pontos na criação, máx 4 inicial)
      attributes: new fields.SchemaField({
        physical: makeAttributeField("clubs", "diamonds"),
        social: makeAttributeField("hearts", "spades"),
        mental: makeAttributeField("diamonds", "clubs"),
        spiritual: makeAttributeField("spades", "hearts")
      }),

      // Passo 3: O Conceito (A Âncora e o Suborno: [O que é] + [O que sabe/acessa] + [O problemão])
      concept: new fields.SchemaField({
        identity: new fields.StringField({ initial: "" }),
        access: new fields.StringField({ initial: "" }),
        trouble: new fields.StringField({ initial: "" }),
        fullStatement: new fields.StringField({ initial: "" })
      }),

      // Passo 4: O Vício e a Virtude (A Estrela de Sete Pontas de São Tomás de Aquino)
      morality: new fields.SchemaField({
        viceAxis: new fields.NumberField({ required: true, integer: true, initial: 1, min: 1, max: 7 }),
        viceText: new fields.StringField({ initial: "Soberba" }),
        virtueAxis: new fields.NumberField({ required: true, integer: true, initial: 1, min: 1, max: 7 }),
        virtueText: new fields.StringField({ initial: "Humildade" }),
        starPoints: new fields.SchemaField({
          ponta1: new fields.BooleanField({ initial: false }),
          ponta2: new fields.BooleanField({ initial: false }),
          ponta3: new fields.BooleanField({ initial: false }),
          ponta4: new fields.BooleanField({ initial: false }),
          ponta5: new fields.BooleanField({ initial: false }),
          ponta6: new fields.BooleanField({ initial: false }),
          ponta7: new fields.BooleanField({ initial: false })
        })
      }),

      // Passo 5: A Epifania (Arcano Maior do Tarô: 0 a XXI)
      epiphany: new fields.SchemaField({
        arcanaKey: new fields.StringField({ initial: "0-louco" }),
        arcanaName: new fields.StringField({ initial: "0. O Louco" }),
        passiveGift: new fields.StringField({ initial: "Imprevisível para entidades." }),
        activeGift: new fields.StringField({ initial: "Ações suicidas dão certo por acaso." }),
        activeUsedInScene: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
        drawnChoices: new fields.ArrayField(new fields.StringField(), { initial: [] }),
        inversionState: new fields.StringField({
          initial: "none",
          choices: ["none", "angelic", "demonic", "crossfire"]
        })
      }),

      // Seção 4: Showdown Cósmico (1x por sessão)
      showdown: new fields.SchemaField({
        usedThisSession: new fields.BooleanField({ initial: false }),
        lastWish: new fields.StringField({ initial: "" })
      }),

      // Seção 5: Corrupção e Estigmas (O Preço da Alma — Limite de 10 Estigmas)
      stigmas: new fields.SchemaField({
        black: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0, max: 10 }),
        red: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0, max: 10 }),
        manifestations: new fields.StringField({ initial: "" })
      }),

      // Estado vital / ferimentos narrativos
      wounds: new fields.SchemaField({
        value: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0, max: 5 }),
        max: new fields.NumberField({ required: true, integer: true, initial: 4, min: 1, max: 10 }),
        conditions: new fields.StringField({ initial: "" }),
        aliveInScene: new fields.BooleanField({ initial: true })
      }),

      biography: new fields.HTMLField({ initial: "" }),
      notes: new fields.HTMLField({ initial: "" })
    };
  }

  prepareDerivedData() {
    // Soma de pontos de Atributos gastos além da base 1 (na criação são 6 pontos extras = total 10)
    const attrs = this.attributes;
    const totalAttrPoints =
      (attrs.physical.value || 1) +
      (attrs.social.value || 1) +
      (attrs.mental.value || 1) +
      (attrs.spiritual.value || 1);
    this.attributePointsSpent = Math.max(0, totalAttrPoints - 4);
    this.attributeCreationRemaining = 6 - this.attributePointsSpent;

    // Labels da escala de atributos
    for (const [key, attr] of Object.entries(this.attributes)) {
      const cfg = FATUM_CONFIG.attributes[key];
      const scale = FATUM_CONFIG.attributeScale[attr.value] ?? FATUM_CONFIG.attributeScale[1];
      attr.scaleLabel = scale.label;
      attr.scaleDescription = scale.description;
      attr.suitSymbol = cfg.symbol;
      attr.suitLabel = cfg.suitLabel;
      attr.oppositeSymbol = cfg.oppositeSymbol;
      attr.oppositeLabel = cfg.oppositeLabel;
      attr.isRed = cfg.isRed;
    }

    // Cálculo de Estigmas e Metamorfose Narrativa (Seção 5)
    const black = Math.max(0, this.stigmas.black || 0);
    const red = Math.max(0, this.stigmas.red || 0);
    const totalStigmas = Math.min(10, black + red);
    this.stigmas.total = totalStigmas;
    this.stigmas.max = 10;
    this.stigmas.isLostSoul = totalStigmas >= 10;

    if (totalStigmas === 0) {
      this.stigmas.dominance = "pure";
      this.stigmas.dominanceLabel = "Humano Livre (Sem Estigmas)";
      this.stigmas.metamorphosisHint = "Sua alma ainda não carrega marcas da Cúria Celeste nem dos Círculos.";
    } else if (black > red) {
      this.stigmas.dominance = "order";
      this.stigmas.dominanceLabel = totalStigmas >= 10 ? "EXECUÇÃO: Executor Celeste (Escravo da Ordem)" : "Marca da Cúria Celeste (Ordem — Fichas Pretas)";
      this.stigmas.metamorphosisHint =
        "Frieza emocional crescente, pupilas de simetria antinatural, sangue que coagula em padrões geométricos, sombra dessincronizada, obsessão por regras e promessas literais.";
    } else if (red > black) {
      this.stigmas.dominance = "entropy";
      this.stigmas.dominanceLabel = totalStigmas >= 10 ? "RUÍNA: Flagelo Infernal (Escravo dos Círculos)" : "Marca dos Círculos (Entropia — Fichas Vermelhas)";
      this.stigmas.metamorphosisHint =
        "Calor febril constante, odor de ozônio/enxofre sob estresse, veias escuras pulsantes, eletrônicos falhando ao toque, impulsos viscerais de excesso e destruição.";
    } else {
      this.stigmas.dominance = "crossfire";
      this.stigmas.dominanceLabel = "Fogo Cruzado (Empate de Cores)";
      this.stigmas.metamorphosisHint =
        "O corpo é rasgado pelas duas forças ao mesmo tempo — espasmos, metade gélida e metade febril, atraindo hostilidade de ambas as facções.";
    }

    // Contagem da Estrela de Sete Pontas
    const sp = this.morality.starPoints;
    this.morality.markedCount = [
      sp.ponta1,
      sp.ponta2,
      sp.ponta3,
      sp.ponta4,
      sp.ponta5,
      sp.ponta6,
      sp.ponta7
    ].filter(Boolean).length;

    // Pontos gastos em Especializações (Passo 2: 4 pontos iniciais; Treinado = 1 pt + 1 pt por foco de Especialista/Mestre)
    const items = this.parent?.items ?? [];
    let specPoints = 0;
    for (const item of items) {
      if (item.type === "specialization") {
        const isTrained = Boolean(item.system.trained || item.system.rank >= 1);
        const focusCount = Array.isArray(item.system.focuses) ? item.system.focuses.length : 0;
        specPoints += (isTrained ? 1 : 0) + focusCount;
      }
    }
    this.specializationPointsSpent = specPoints;
    this.specializationCreationRemaining = 4 - specPoints;

    // Sincroniza dados da Epifania selecionada
    const epCfg = FATUM_CONFIG.epiphanies.find((e) => e.key === this.epiphany.arcanaKey);
    if (epCfg) {
      this.epiphany.number = epCfg.number;
      this.epiphany.angelicInversion = epCfg.angelicInversion;
      this.epiphany.demonicInversion = epCfg.demonicInversion;
    }
  }
}

/**
 * DataModel para NPCs (Mundanos, Agentes da Banca, Executores Celestes e Flagelos Infernais)
 */
export class FatumNpcData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      faction: new fields.StringField({
        initial: "banca",
        choices: ["mundano", "banca", "curia", "circulos", "arcano_rival"]
      }),
      archetype: new fields.StringField({ initial: "Agente da Banca" }),
      threatDifficulty: new fields.NumberField({ required: true, integer: true, initial: 2, min: 0, max: 4 }),

      attributes: new fields.SchemaField({
        physical: makeAttributeField("clubs", "diamonds"),
        social: makeAttributeField("hearts", "spades"),
        mental: makeAttributeField("diamonds", "clubs"),
        spiritual: makeAttributeField("spades", "hearts")
      }),

      wounds: new fields.SchemaField({
        value: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
        max: new fields.NumberField({ required: true, integer: true, initial: 3, min: 1 })
      }),

      temptationOffer: new fields.StringField({ initial: "" }),
      notes: new fields.HTMLField({ initial: "" })
    };
  }

  prepareDerivedData() {
    for (const [key, attr] of Object.entries(this.attributes)) {
      const cfg = FATUM_CONFIG.attributes[key];
      const scale = FATUM_CONFIG.attributeScale[attr.value] ?? FATUM_CONFIG.attributeScale[1];
      attr.scaleLabel = scale.label;
      attr.suitSymbol = cfg.symbol;
      attr.suitLabel = cfg.suitLabel;
      attr.isRed = cfg.isRed;
    }
  }
}
