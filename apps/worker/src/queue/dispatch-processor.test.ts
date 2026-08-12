import { describe, expect, it, vi } from "vitest";
import { processDispatchJob, type DispatchProcessorDeps } from "./dispatch-processor.js";
import type { DispatchJobData } from "./dispatch-queue.js";

const baseData: DispatchJobData = {
  attendanceId: "attendance-1",
  customerId: "customer-1",
  customerName: "Maria",
  customerPhone: "+5511987654321",
  serviceName: "Corte de cabelo",
  daysSinceAttended: 25,
  messageTemplate: "Olá {nome}, já se passaram {dias} dias do seu {servico}!",
};

function buildDeps(overrides: Partial<DispatchProcessorDeps> = {}): DispatchProcessorDeps {
  return {
    sender: { send: vi.fn().mockResolvedValue({ success: true }) },
    sleep: vi.fn().mockResolvedValue(undefined),
    randomDelayMs: vi.fn().mockReturnValue(20_000),
    markAttendanceNotified: vi.fn().mockResolvedValue(undefined),
    createDispatchLog: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("processDispatchJob", () => {
  it("envia a mensagem com as tags substituídas", async () => {
    const deps = buildDeps();

    await processDispatchJob(baseData, deps);

    expect(deps.sender.send).toHaveBeenCalledWith(
      "+5511987654321",
      "Olá Maria, já se passaram 25 dias do seu Corte de cabelo!",
    );
  });

  it("em caso de sucesso, marca o atendimento como notificado e grava log SUCCESS", async () => {
    const deps = buildDeps();

    const result = await processDispatchJob(baseData, deps);

    expect(result.success).toBe(true);
    expect(deps.markAttendanceNotified).toHaveBeenCalledWith("attendance-1");
    expect(deps.createDispatchLog).toHaveBeenCalledWith("attendance-1", "SUCCESS");
  });

  it("em caso de falha, não marca como notificado e grava log FAILED com o erro", async () => {
    const deps = buildDeps({
      sender: { send: vi.fn().mockResolvedValue({ success: false, error: "boom" }) },
    });

    const result = await processDispatchJob(baseData, deps);

    expect(result.success).toBe(false);
    expect(deps.markAttendanceNotified).not.toHaveBeenCalled();
    expect(deps.createDispatchLog).toHaveBeenCalledWith("attendance-1", "FAILED", "boom");
  });

  it("aguarda o delay randômico antes de concluir, tanto em sucesso quanto em falha", async () => {
    const deps = buildDeps({ randomDelayMs: vi.fn().mockReturnValue(33_000) });

    await processDispatchJob(baseData, deps);

    expect(deps.randomDelayMs).toHaveBeenCalled();
    expect(deps.sleep).toHaveBeenCalledWith(33_000);
  });
});
