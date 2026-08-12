import { describe, expect, it } from "vitest";
import { renderTemplate } from "./message-template.js";

describe("renderTemplate", () => {
  it("substitui todas as ocorrências de {nome}, {servico} e {dias}", () => {
    const result = renderTemplate("Olá {nome}! Já se passaram {dias} dias do seu {servico}. Volte, {nome}!", {
      customerName: "Maria",
      serviceName: "Corte de cabelo",
      daysSinceAttended: 25,
    });

    expect(result).toBe(
      "Olá Maria! Já se passaram 25 dias do seu Corte de cabelo. Volte, Maria!",
    );
  });

  it("mantém o template intacto quando não há tags reconhecidas", () => {
    const result = renderTemplate("Mensagem sem variáveis.", {
      customerName: "Maria",
      serviceName: "Corte de cabelo",
      daysSinceAttended: 25,
    });

    expect(result).toBe("Mensagem sem variáveis.");
  });
});
