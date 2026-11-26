import { SYSTEM_ID, FATUM_CONFIG } from "./config.mjs";
import { registerSystemSettings } from "./settings.mjs";
import { FatumArcanoData, FatumNpcData } from "./data/actors.mjs";
import {
  FatumSpecializationData,
  FatumEpiphanyData,
  FatumEquipmentData,
  FatumStigmaData
} from "./data/items.mjs";
import { FatumActor } from "./documents/actor.mjs";
import { FatumItem } from "./documents/item.mjs";
import { CardStateManager } from "./models/card-state.mjs";
import { FatumEngine } from "./helpers/fatum-engine.mjs";
import { BancaTableApp } from "./apps/banca-table-app.mjs";
import { FatumTestDialog } from "./apps/test-dialog.mjs";
import { FatumActorSheet } from "./sheets/actor-sheet.mjs";
import { FatumItemSheet } from "./sheets/item-sheet.mjs";

let bancaTableInstance = null;

export function openBancaTable() {
  if (!bancaTableInstance) bancaTableInstance = new BancaTableApp();
  bancaTableInstance.render({ force: true });
  return bancaTableInstance;
}

function registerHandlebarsHelpers() {
  Handlebars.registerHelper("eq", (a, b) => a === b);
  Handlebars.registerHelper("ne", (a, b) => a !== b);
  Handlebars.registerHelper("gt", (a, b) => Number(a) > Number(b));
  Handlebars.registerHelper("gte", (a, b) => Number(a) >= Number(b));
  Handlebars.registerHelper("lt", (a, b) => Number(a) < Number(b));
  Handlebars.registerHelper("lte", (a, b) => Number(a) <= Number(b));
  Handlebars.registerHelper("and", (...args) => args.slice(0, -1).every(Boolean));
  Handlebars.registerHelper("or", (...args) => args.slice(0, -1).some(Boolean));
  Handlebars.registerHelper("not", (a) => !a);
  Handlebars.registerHelper("add", (a, b) => (Number(a) || 0) + (Number(b) || 0));
}

/* ========================================================================== */
/*  HOOK: INIT                                                                */
/* ========================================================================== */
Hooks.once("init", () => {
  console.log(`${SYSTEM_ID} | Inicializando Fatum Fractum — O Destino Partido (SRD) para Foundry VTT v13/v14`);

  CONFIG.FATUM = FATUM_CONFIG;
  registerSystemSettings(() => {
    if (bancaTableInstance?.rendered) bancaTableInstance.render();
  });
  registerHandlebarsHelpers();

  CONFIG.Actor.documentClass = FatumActor;
  CONFIG.Actor.dataModels = {
    arcano: FatumArcanoData,
    npc: FatumNpcData
  };

  CONFIG.Item.documentClass = FatumItem;
  CONFIG.Item.dataModels = {
    specialization: FatumSpecializationData,
    epiphany: FatumEpiphanyData,
    equipment: FatumEquipmentData,
    stigma: FatumStigmaData
  };

  const ActorsCollection = foundry.documents?.collections?.Actors ?? Actors;
  const ItemsCollection = foundry.documents?.collections?.Items ?? Items;
  const CoreActorSheet = foundry.appv1?.sheets?.ActorSheet ?? ActorSheet;
  const CoreItemSheet = foundry.appv1?.sheets?.ItemSheet ?? ItemSheet;

  ActorsCollection.unregisterSheet("core", CoreActorSheet);
  ActorsCollection.registerSheet(SYSTEM_ID, FatumActorSheet, {
    types: ["arcano", "npc"],
    makeDefault: true,
    label: "FATUM.Sheet.Actor"
  });

  ItemsCollection.unregisterSheet("core", CoreItemSheet);
  ItemsCollection.registerSheet(SYSTEM_ID, FatumItemSheet, {
    makeDefault: true,
    label: "FATUM.Sheet.Item"
  });

  // Atalho de teclado Ctrl+B para abrir A Mesa da Banca
  game.keybindings.register(SYSTEM_ID, "openBancaTable", {
    name: "FATUM.Keybindings.OpenBancaTable",
    editable: [{ key: "KeyB", modifiers: ["Control"] }],
    onDown: () => {
      openBancaTable();
      return true;
    }
  });

  globalThis.fatumFractum = {
    config: FATUM_CONFIG,
    FatumEngine,
    CardStateManager,
    BancaTableApp,
    FatumTestDialog,
    openBancaTable
  };
});

/* ========================================================================== */
/*  HOOK: READY (Inicialização do Baralho de 52 Cartas, Saco e Socket)        */
/* ========================================================================== */
Hooks.once("ready", async () => {
  if (game.user.isGM) {
    if (game.settings.get(SYSTEM_ID, "autoBootstrapDeck")) {
      await FatumEngine.bootstrapWorldZones({ notify: false });
    }
    const econ = FatumEngine.getEconomy();
    if (!econ.initialized) {
      await FatumEngine.prepareSessionBlindBag({ resetBanca: true });
    }
  }

  // Socket para que jogadores possam atualizar o Saco do Livre-Arbítrio e Showdown via GM ativo
  game.socket.on(`system.${SYSTEM_ID}`, async (payload) => {
    if (!game.user.isGM) return;
    if (payload?.type === "updateEconomy" && payload.patch) {
      await FatumEngine.updateEconomy(payload.patch);
    }
  });
});

/* ========================================================================== */
/*  HOOK: CRIAÇÃO DE NOVO ARCANO (Popula 12 Especializações automaticamente)  */
/* ========================================================================== */
Hooks.on("createActor", async (actor, options, userId) => {
  if (game.user.id !== userId) return;
  if (actor.type === "arcano" && actor.items.size === 0) {
    await actor.seedCoreSpecializations();
  }
});

/* ========================================================================== */
/*  HOOK: BOTÕES NOS CONTROLES DE CENA (v13 & v14) E DIRETÓRIO DE CARTAS      */
/* ========================================================================== */
Hooks.on("getSceneControlButtons", (controls) => {
  const bancaTool = {
    name: "fatumBancaTable",
    title: "FATUM.BancaApp.Title",
    icon: "fa-solid fa-diamond",
    order: 98,
    button: true,
    visible: true,
    onChange: () => {
      openBancaTable();
    },
    onClick: () => {
      openBancaTable();
    }
  };

  if (Array.isArray(controls)) {
    for (const group of controls) {
      if (Array.isArray(group.tools)) {
        if (!group.tools.some((t) => t.name === "fatumBancaTable")) {
          group.tools.push({ ...bancaTool });
        }
      } else if (group.tools && typeof group.tools === "object") {
        group.tools.fatumBancaTable = { ...bancaTool };
      }
    }
  } else if (controls && typeof controls === "object") {
    for (const group of Object.values(controls)) {
      if (!group) continue;
      if (Array.isArray(group.tools)) {
        if (!group.tools.some((t) => t.name === "fatumBancaTable")) {
          group.tools.push({ ...bancaTool });
        }
      } else if (group.tools && typeof group.tools === "object") {
        group.tools.fatumBancaTable = { ...bancaTool };
      }
    }
  }
});

Hooks.on("renderSceneControls", (app, html) => {
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root) return;
  root.querySelectorAll("[data-tool='fatumBancaTable']").forEach((btn) => {
    if (btn.dataset.fatumBound === "true") return;
    btn.dataset.fatumBound = "true";
    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      openBancaTable();
    });
  });
});

Hooks.on("renderCardsDirectory", (app, html) => {
  const root = html instanceof HTMLElement ? html : html[0];
  if (!root || root.querySelector(".fatum-banca-dir-btn")) return;

  const headerActions = root.querySelector(".header-actions");
  if (!headerActions) return;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "fatum-banca-dir-btn";
  btn.innerHTML = `<i class="fa-solid fa-diamond"></i> A Mesa da Banca`;
  btn.addEventListener("click", (ev) => {
    ev.preventDefault();
    openBancaTable();
  });
  headerActions.appendChild(btn);
});

/* ========================================================================== */
/*  HOOK: BOTÕES INTERATIVOS NOS CARDS DE CHAT (CARTEIRADA & FALHA CRÍTICA)   */
/* ========================================================================== */
Hooks.on("renderChatMessageHTML", (message, html) => {
  attachChatActionListeners(message, html);
});

Hooks.on("renderChatMessage", (message, html) => {
  const root = html instanceof HTMLElement ? html : html[0];
  if (root) attachChatActionListeners(message, root);
});

function attachChatActionListeners(message, root) {
  if (!root || root.dataset.fatumBound === "true") return;
  root.dataset.fatumBound = "true";

  root.querySelectorAll("[data-fatum-action]").forEach((btn) => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const action = btn.dataset.fatumAction;
      const testState = message.getFlag(SYSTEM_ID, "testState");

      if (action === "useCarteirada") {
        await FatumEngine.applyCarteiradaOnMessage(message);
      } else if (action === "critMiserableFail" && testState) {
        await ChatMessage.create({
          content: `
            <div class="fatum-chat-card fatum-chat-test">
              <div class="fatum-chat-header">
                <span>💀</span>
                <strong>ESCOLHA DO OLHO DA BANCA: FRACASSO MISERÁVEL</strong>
              </div>
              <div class="fatum-chat-body">
                <p><strong>${testState.actorName}</strong> escolheu ignorar seus sucessos automáticos e aceitar o <strong>Fracasso Miserável</strong> e suas consequências mundanas para não dar brecha à Banca!</p>
              </div>
            </div>`
        });
      } else if (action === "critBancaIntrusion" && testState) {
        await FatumEngine.spendChipFromBancaToBag({
          reason: "Intrusão da Banca (Olho da Banca em Falha Crítica)",
          actorName: testState.actorName,
          detail: `${testState.actorName} manteve o sucesso automático da Especialização, mas aceitou a Intrusão da Banca na cena (+1 Ficha enviada para o Saco do Livre-Arbítrio)!`
        });
      }
    });
  });
}

/* ========================================================================== */
/*  HOOK: ATUALIZAÇÃO REATIVA DA MESA DA BANCA QUANDO CARTAS MUDAM            */
/* ========================================================================== */
for (const hookName of ["createCard", "updateCard", "deleteCard", "updateCards", "createCards", "deleteCards"]) {
  Hooks.on(hookName, () => {
    if (bancaTableInstance?.rendered) {
      bancaTableInstance.render();
    }
  });
}
