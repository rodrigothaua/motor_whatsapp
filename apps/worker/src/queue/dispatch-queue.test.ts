import { afterAll, describe, expect, it } from "vitest";
import { dispatchQueue, type DispatchJobData } from "./dispatch-queue.js";
import { redisConnection } from "../lib/redis.js";

describe("dispatchQueue", () => {
  afterAll(async () => {
    await dispatchQueue.obliterate({ force: true });
    await dispatchQueue.close();
    await redisConnection.quit();
  });

  it("conecta ao Redis e permite enfileirar um job", async () => {
    const data: DispatchJobData = {
      attendanceId: "attendance-1",
      customerId: "customer-1",
      customerName: "Maria",
      customerPhone: "+5511987654321",
      serviceName: "Corte de cabelo",
      daysSinceAttended: 25,
      messageTemplate: "Olá {nome}, já se passaram {dias} dias!",
    };

    const job = await dispatchQueue.add("dispatch", data);

    expect(job.id).toBeDefined();
    const counts = await dispatchQueue.getJobCounts("waiting", "wait");
    const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
    expect(total).toBeGreaterThanOrEqual(1);
  });
});
