import { prisma } from "@motor-whatsapp/db";
import { Worker, type Job } from "bullmq";
import { redisConnection } from "../lib/redis.js";
import { MockWhatsappSender } from "../whatsapp/mock-whatsapp-sender.js";
import type { WhatsappSender } from "../whatsapp/whatsapp-sender.js";
import { DISPATCH_QUEUE_NAME, type DispatchJobData } from "./dispatch-queue.js";
import { processDispatchJob, type DispatchProcessorDeps } from "./dispatch-processor.js";
import { randomDispatchDelayMs } from "./random-delay.js";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface CreateDispatchWorkerOptions {
  sender?: WhatsappSender;
  randomDelayMs?: () => number;
}

export function createDispatchWorker(options: CreateDispatchWorkerOptions = {}) {
  const deps: DispatchProcessorDeps = {
    sender: options.sender ?? new MockWhatsappSender(),
    sleep,
    randomDelayMs: options.randomDelayMs ?? randomDispatchDelayMs,
    markAttendanceNotified: async (attendanceId) => {
      await prisma.attendance.update({
        where: { id: attendanceId },
        data: { lastNotifiedAt: new Date() },
      });
    },
    createDispatchLog: async (attendanceId, status, errorMessage) => {
      await prisma.dispatchLog.create({
        data: { attendanceId, status, errorMessage },
      });
    },
  };

  // Concorrência 1: cada job só começa depois que o anterior (incluindo o delay
  // anti-bloqueio) terminou — ver "Alternativas consideradas" em design.md.
  return new Worker<DispatchJobData>(
    DISPATCH_QUEUE_NAME,
    (job: Job<DispatchJobData>) => processDispatchJob(job.data, deps),
    { connection: redisConnection, concurrency: 1 },
  );
}
