export class FatumItem extends Item {
  async sendToChat() {
    const actor = this.actor;
    let details = this.system.description || "";

    if (this.type === "specialization") {
      details = `
        <p><strong>Grau:</strong> ${this.system.rankLabel} (+${this.system.autoSuccesses} Sucesso(s) Automático(s))</p>
        ${this.system.specialistFocus ? `<p><strong>Especialista (+2):</strong> ${this.system.specialistFocus}</p>` : ""}
        ${this.system.masterFocus ? `<p><strong>Mestre (+3):</strong> ${this.system.masterFocus}</p>` : ""}
        ${details}`;
    } else if (this.type === "epiphany") {
      details = `
        <p><strong>Passivo:</strong> ${this.system.passiveGift}</p>
        <p><strong>Ativo:</strong> ${this.system.activeGift}</p>
        ${details}`;
    }

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="fatum-chat-card">
          <div class="fatum-chat-header">
            <strong>${this.name}</strong>
          </div>
          <div class="fatum-chat-body">${details}</div>
        </div>`
    });
  }
}
