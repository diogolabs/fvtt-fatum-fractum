import { SYSTEM_ID, FATUM_CONFIG } from "./config.mjs";

export function registerSystemSettings(onUpdateCallback = null) {
  const triggerRefresh = () => {
    if (typeof onUpdateCallback === "function") onUpdateCallback();
    for (const app of Object.values(ui.windows ?? {})) {
      if (app?.render) app.render();
    }
    if (foundry.applications?.instances) {
      for (const app of foundry.applications.instances.values()) {
        if (app?.rendered) app.render();
      }
    }
  };

  /**
   * Estado global da Economia do Livre-Arbítrio, Estrela de Sete Pontas e A Banca
   */
  game.settings.register(SYSTEM_ID, "worldEconomy", {
    name: "Economia do Livre-Arbítrio e A Banca",
    scope: "world",
    config: false,
    type: Object,
    default: {
      initialized: false,
      baseBonus: 0, // Evolução permanente pela Estrela de Sete Pontas (+1 por ciclo completo)
      playerCountOverride: null,
      // Fichas atualmente dentro do Saco do Livre-Arbítrio (ex: ["black", "red"])
      freeWillBag: ["black", "red"],
      // Fichas visíveis na reserva da Banca (Arauto)
      bancaReserve: {
        black: 0,
        red: 0
      },
      // Estrela de Sete Pontas Coletiva (Ressonância do Grupo)
      starPoints: {
        ponta1: false,
        ponta2: false,
        ponta3: false,
        ponta4: false,
        ponta5: false,
        ponta6: false,
        ponta7: false
      },
      starCyclesCompleted: 0,
      apocalypseTriggers: 0,
      // Estado do Showdown Cósmico Ativo na Mesa da Banca
      activeShowdown: {
        active: false,
        stage: "idle", // "idle" | "flirt_banca" | "player_decision" | "banca_response" | "revealed"
        actorId: null,
        actorName: "",
        userId: null,
        wish: "",
        degree: 1, // 1 Lógico, 2 Ilógico, 3 Impossível
        drawnChips: [], // ["black", "red", ...] puxadas às cegas do Saco
        dominance: "order", // "order" | "entropy" | "tie"
        tiebreakerChoice: "order",
        playerCards: [],
        bancaCards: [],
        communityCards: [],
        bancaFlirtText: "",
        playerFlirtText: "",
        playerFlirted: false,
        channeledEpiphany: false,
        outcome: null, // "player_win" | "banca_win" | "player_fold" | "banca_fold"
        resultSummary: ""
      }
    },
    onChange: triggerRefresh
  });

  game.settings.register(SYSTEM_ID, "fixedPlayerCount", {
    name: "FATUM.Settings.FixedPlayerCount.Name",
    hint: "FATUM.Settings.FixedPlayerCount.Hint",
    scope: "world",
    config: true,
    type: Number,
    default: 0,
    onChange: triggerRefresh
  });

  game.settings.register(SYSTEM_ID, "totalBagPoolSize", {
    name: "FATUM.Settings.TotalBagPoolSize.Name",
    hint: "FATUM.Settings.TotalBagPoolSize.Hint",
    scope: "world",
    config: true,
    type: Number,
    default: 50,
    onChange: triggerRefresh
  });

  game.settings.register(SYSTEM_ID, "autoBootstrapDeck", {
    name: "FATUM.Settings.AutoBootstrapDeck.Name",
    hint: "FATUM.Settings.AutoBootstrapDeck.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });
}
