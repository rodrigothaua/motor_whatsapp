import { afterAll, describe, expect, it } from "vitest";
import { CRON_SCHEDULER_ID, cronQueue, scheduleEligibilityCron } from "./schedule.js";
import { redisConnection } from "../lib/redis.js";

describe("scheduleEligibilityCron", () => {
  afterAll(async () => {
    await cronQueue.removeJobScheduler(CRON_SCHEDULER_ID);
    await cronQueue.obliterate({ force: true });
    await cronQueue.close();
  });

  it("registra um job scheduler repetível com o padrão configurado", async () => {
    await scheduleEligibilityCron("0 9 * * *");

    const registered = await cronQueue.getJobScheduler(CRON_SCHEDULER_ID);

    expect(registered).toBeDefined();
    expect(registered?.pattern).toBe("0 9 * * *");
  });

  it("é idempotente: reagendar com o mesmo id atualiza em vez de duplicar", async () => {
    await scheduleEligibilityCron("0 9 * * *");
    await scheduleEligibilityCron("30 8 * * *");

    const count = await cronQueue.getJobSchedulersCount();
    const registered = await cronQueue.getJobScheduler(CRON_SCHEDULER_ID);

    expect(count).toBe(1);
    expect(registered?.pattern).toBe("30 8 * * *");
  });
});

afterAll(async () => {
  await redisConnection.quit();
});
