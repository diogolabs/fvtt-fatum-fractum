import { SYSTEM_ID } from "../config.mjs";

export const DEFAULT_CARD_STATE = {
  tapped: false,
  boardRole: null, // "community" | "showdown" | "test_draw" | "banca_hole" | "player_hole"
  communitySlot: null, // 1..3 (Flop), 4 (Turn), 5 (River)
  playedBy: "",
  ownerActorId: null,
  isSuccessCard: false,
  isOppositeSuit: false
};

export const DEFAULT_STACK_STATE = {
  gameMode: "fatum",
  zoneType: "deck", // "deck" | "hand" | "community" | "discard" | "tarot"
  ownerUserId: null,
  ownerActorId: null
};

/**
 * Gerenciador de Flags para Cartas e Baralhos (baseado em fvtt-card-table)
 */
export class CardStateManager {
  static getCardState(card) {
    const raw = card.getFlag(SYSTEM_ID, "state") ?? {};
    return foundry.utils.mergeObject(foundry.utils.deepClone(DEFAULT_CARD_STATE), raw);
  }

  static async updateCardState(card, patch) {
    const current = this.getCardState(card);
    const updated = foundry.utils.mergeObject(current, patch, { inplace: false });
    return card.setFlag(SYSTEM_ID, "state", updated);
  }

  static getStackState(stack) {
    const raw = stack.getFlag(SYSTEM_ID, "stackState") ?? {};
    return foundry.utils.mergeObject(foundry.utils.deepClone(DEFAULT_STACK_STATE), raw);
  }

  static async updateStackState(stack, patch) {
    const current = this.getStackState(stack);
    const updated = foundry.utils.mergeObject(current, patch, { inplace: false });
    return stack.setFlag(SYSTEM_ID, "stackState", updated);
  }
}
