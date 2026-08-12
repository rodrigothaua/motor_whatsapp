import { DEFAULT_ORG_ID, prisma } from "@motor-whatsapp/db";
import type { Worker } from "bullmq";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { dispatchQueue, type DispatchJobData } from "./dispatch-queue.js";
import { createDispatchWorker } from "./dispatch-worker.js";
import { MockWhatsappSender } from "../whatsapp/mock-whatsapp-sender.js";

async function seedAttendance() {
  const service = await prisma.service.create({
    data: {
      organizationId: DEFAULT_ORG_ID,
      name: `Serviço ${Math.random().toString(36).slice(2, 8)}`,
      returnDays: 25,
      messageTemplate: "Olá {nome}, já se passaram {dias} dias do seu {servico}!",
    },
  });
  const customer = await prisma.customer.create({
    data: {
      organizationId: DEFAULT_ORG_ID,
      name: "Maria",
      phone: `+551190000${Math.floor(Math.random() * 9000 + 1000)}`,
    },
  });
  const attendance = await prisma.attendance.create({
    data: { customerId: customer.id, serviceId: service.id, attendedAt: new Date() },
  });

  return { service, customer, attendance };
}

function waitForCompletion(worker: Worker, jobId: string) {
  return new Promise<void>((resolve, reject) => {
    worker.on("completed", (job) => {
      if (job.id === jobId) resolve();
    });
    worker.on("failed", (job, err) => {
      if (job?.id === jobId) reject(err);
    });
  });
}

describe("dispatch worker (integração)", () => {
  let worker: Worker | undefined;

  beforeAll(async () => {
    await dispatchQueue.obliterate({ force: true });
  });

  afterEach(async () => {
    await worker?.close();
    worker = undefined;
  });

  afterAll(async () => {
    await dispatchQueue.obliterate({ force: true });
    await dispatchQueue.close();
    await prisma.attendance.deleteMany({ where: { service: { organizationId: DEFAULT_ORG_ID } } });
    await prisma.customer.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
    await prisma.service.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
  });

  it("em sucesso: marca last_notified_at e grava DispatchLog SUCCESS", async () => {
    const { attendance, customer, service } = await seedAttendance();

    worker = createDispatchWorker({
      sender: new MockWhatsappSender(0),
      randomDelayMs: () => 10,
    });

    const jobData: DispatchJobData = {
      attendanceId: attendance.id,
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      serviceName: service.name,
      daysSinceAttended: 0,
      messageTemplate: service.messageTemplate,
    };
    const job = await dispatchQueue.add("dispatch", jobData, { jobId: attendance.id });

    await waitForCompletion(worker, job.id!);

    const updated = await prisma.attendance.findUniqueOrThrow({ where: { id: attendance.id } });
    expect(updated.lastNotifiedAt).not.toBeNull();

    const logs = await prisma.dispatchLog.findMany({ where: { attendanceId: attendance.id } });
    expect(logs).toHaveLength(1);
    expect(logs[0].status).toBe("SUCCESS");
  });

  it("em falha: mantém last_notified_at nulo e grava DispatchLog FAILED", async () => {
    const { attendance, customer, service } = await seedAttendance();

    worker = createDispatchWorker({
      sender: new MockWhatsappSender(1),
      randomDelayMs: () => 10,
    });

    const jobData: DispatchJobData = {
      attendanceId: attendance.id,
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      serviceName: service.name,
      daysSinceAttended: 0,
      messageTemplate: service.messageTemplate,
    };
    const job = await dispatchQueue.add("dispatch", jobData, { jobId: attendance.id });

    await waitForCompletion(worker, job.id!);

    const updated = await prisma.attendance.findUniqueOrThrow({ where: { id: attendance.id } });
    expect(updated.lastNotifiedAt).toBeNull();

    const logs = await prisma.dispatchLog.findMany({ where: { attendanceId: attendance.id } });
    expect(logs).toHaveLength(1);
    expect(logs[0].status).toBe("FAILED");
    expect(logs[0].errorMessage).toBeTruthy();
  });
});
