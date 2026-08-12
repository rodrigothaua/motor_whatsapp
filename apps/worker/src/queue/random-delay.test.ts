import { describe, expect, it } from "vitest";
import { MAX_DISPATCH_DELAY_MS, MIN_DISPATCH_DELAY_MS, randomDispatchDelayMs } from "./random-delay.js";

describe("randomDispatchDelayMs", () => {
  it("sempre retorna um inteiro entre 15000 e 45000 (padrão)", () => {
    for (let i = 0; i < 200; i++) {
      const delay = randomDispatchDelayMs();
      expect(Number.isInteger(delay)).toBe(true);
      expect(delay).toBeGreaterThanOrEqual(MIN_DISPATCH_DELAY_MS);
      expect(delay).toBeLessThanOrEqual(MAX_DISPATCH_DELAY_MS);
    }
  });

  it("respeita limites customizados", () => {
    for (let i = 0; i < 50; i++) {
      const delay = randomDispatchDelayMs(100, 200);
      expect(delay).toBeGreaterThanOrEqual(100);
      expect(delay).toBeLessThanOrEqual(200);
    }
  });
});
