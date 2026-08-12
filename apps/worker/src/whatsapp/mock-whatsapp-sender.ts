import type { SendResult, WhatsappSender } from "./whatsapp-sender.js";

export class MockWhatsappSender implements WhatsappSender {
  private readonly failureRate: number;

  constructor(failureRate = Number(process.env.MOCK_WHATSAPP_FAILURE_RATE ?? "0.05")) {
    this.failureRate = failureRate;
  }

  async send(phone: string, message: string): Promise<SendResult> {
    const shouldFail = Math.random() < this.failureRate;

    console.log(
      `[MockWhatsappSender] ${shouldFail ? "falha simulada ao enviar" : "enviando"} para ${phone}: "${message}"`,
    );

    if (shouldFail) {
      return { success: false, error: "Falha simulada pelo MockWhatsappSender" };
    }
    return { success: true };
  }
}
