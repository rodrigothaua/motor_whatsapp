import { describe, expect, it } from "vitest";
import { templateWarnings } from "./template-warnings.js";

describe("templateWarnings", () => {
  it("retorna vazio quando o template contém uma tag reconhecida", () => {
    expect(templateWarnings("Olá {nome}, sentimos sua falta!")).toEqual([]);
    expect(templateWarnings("Já faz {dias} dias desde {servico}.")).toEqual([]);
  });

  it("retorna aviso quando nenhuma tag reconhecida está presente", () => {
    const warnings = templateWarnings("Mensagem sem nenhuma variável.");
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/nenhuma tag reconhecida/i);
  });
});
