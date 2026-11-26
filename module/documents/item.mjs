export class FatumItem extends Item {
  async sendToChat() {
    const actor = this.actor;
    let details = this.system.description || "";

    if (this.type === "specialization") {
      const focuses = Array.isArray(this.system.focuses) ? this.system.focuses : [];
      const focusesHtml = focuses.length
        ? `<ul>${focuses.map((f) => `<li><strong>${f.tier === "master" ? "Mestre (+3)" : "Especialista (+2)"}:</strong> ${f.name || "Foco"}</li>`).join("")}</ul>`
        : "";
      details = `
        <p><strong>Área Base:</strong> ${this.system.trained ? "Treinado (+1 Sucesso Automático)" : "Ignorante (+0)"}</p>
        ${focusesHtml}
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
