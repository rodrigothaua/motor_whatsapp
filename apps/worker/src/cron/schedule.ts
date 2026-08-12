import { Queue, Worker } from "bullmq";
import { redisConnection } from "../lib/redis.js";
import { runEligibilityCheck } from "./eligibility.js";

export const CRON_QUEUE_NAME = "eligibility-cron";
export const CRON_SCHEDULER_ID = "eligibility-daily";

export const cronQueue = new Queue(CRON_QUEUE_NAME, { connection: redisConnection });

export function createCronWorker() {
  return new Worker(
    CRON_QUEUE_NAME,
    async () => {
      const { enqueued } = await runEligibilityCheck();
      return { enqueued };
    },
    { connection: redisConnection },
  );
}

export async function scheduleEligibilityCron(pattern = process.env.CRON_PATTERN ?? "0 9 * * *") {
  await cronQueue.upsertJobScheduler(
    CRON_SCHEDULER_ID,
    { pattern },
    { name: "run-eligibility" },
  );
}
