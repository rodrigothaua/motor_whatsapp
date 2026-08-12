import { describe, expect, it } from "vitest";
import { isValidPhone } from "./phone.js";

describe("isValidPhone", () => {
  it("aceita números em formato E.164 válido", () => {
    expect(isValidPhone("+5511987654321")).toBe(true);
    expect(isValidPhone("+12025550123")).toBe(true);
  });

  it("rejeita números sem '+', com letras ou muito curtos/longos", () => {
    expect(isValidPhone("5511987654321")).toBe(false);
    expect(isValidPhone("+55abc7654321")).toBe(false);
    expect(isValidPhone("+1")).toBe(false);
    expect(isValidPhone("+" + "1".repeat(20))).toBe(false);
    expect(isValidPhone("")).toBe(false);
  });
});
