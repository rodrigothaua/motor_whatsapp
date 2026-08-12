import { describe, expect, it } from "vitest";
import { MockWhatsappSender } from "./mock-whatsapp-sender.js";

describe("MockWhatsappSender", () => {
  it("sempre retorna sucesso quando failureRate = 0", async () => {
    const sender = new MockWhatsappSender(0);

    for (let i = 0; i < 10; i++) {
      const result = await sender.send("+5511987654321", "Olá!");
      expect(result).toEqual({ success: true });
    }
  });

  it("sempre retorna falha com mensagem de erro quando failureRate = 1", async () => {
    const sender = new MockWhatsappSender(1);

    const result = await sender.send("+5511987654321", "Olá!");

    expect(result.success).toBe(false);
    expect(result.error).toBeTruthy();
  });
});
