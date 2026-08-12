import { DEFAULT_ORG_ID, prisma } from "@motor-whatsapp/db";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { findEligibleAttendances, runEligibilityCheck } from "./eligibility.js";
import { dispatchQueue } from "../queue/dispatch-queue.js";

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

async function createService(returnDays: number, active = true) {
  return prisma.service.create({
    data: {
      organizationId: DEFAULT_ORG_ID,
      name: `Serviço ${Math.random().toString(36).slice(2, 8)}`,
      returnDays,
      messageTemplate: "Olá {nome}, já se passaram {dias} dias!",
      active,
    },
  });
}

async function createCustomer(phone: string) {
  return prisma.customer.create({
    data: { organizationId: DEFAULT_ORG_ID, name: "Cliente Teste", phone },
  });
}

describe("findEligibleAttendances", () => {
  beforeEach(async () => {
    await prisma.attendance.deleteMany({ where: { service: { organizationId: DEFAULT_ORG_ID } } });
    await prisma.customer.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
    await prisma.service.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
    await prisma.organization.update({
      where: { id: DEFAULT_ORG_ID },
      data: { whatsappStatus: "CONNECTED" },
    });
  });

  afterAll(async () => {
    await prisma.attendance.deleteMany({ where: { service: { organizationId: DEFAULT_ORG_ID } } });
    await prisma.customer.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
    await prisma.service.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
    await prisma.organization.update({
      where: { id: DEFAULT_ORG_ID },
      data: { whatsappStatus: "DISCONNECTED" },
    });
  });

  it("retorna o cliente quando o prazo foi atingido e nunca foi notificado", async () => {
    const service = await createService(10);
    const customer = await createCustomer("+5511900000001");
    const attendance = await prisma.attendance.create({
      data: { customerId: customer.id, serviceId: service.id, attendedAt: daysAgo(15) },
    });

    const rows = await findEligibleAttendances();

    expect(rows.map((r) => r.attendanceId)).toContain(attendance.id);
  });

  it("exclui o cliente notificado há menos de 15 dias", async () => {
    const service = await createService(10);
    const customer = await createCustomer("+5511900000002");
    await prisma.attendance.create({
      data: {
        customerId: customer.id,
        serviceId: service.id,
        attendedAt: daysAgo(15),
        lastNotifiedAt: daysAgo(5),
      },
    });

    const rows = await findEligibleAttendances();

    expect(rows.filter((r) => r.customerPhone === "+5511900000002")).toHaveLength(0);
  });

  it("considera apenas o atendimento mais recente por serviço", async () => {
    const service = await createService(10);
    const customer = await createCustomer("+5511900000003");
    // Atendimento antigo já venceria o prazo, mas foi superado por um mais novo
    // que ainda não atingiu return_days — não deve aparecer.
    await prisma.attendance.create({
      data: { customerId: customer.id, serviceId: service.id, attendedAt: daysAgo(30) },
    });
    const recent = await prisma.attendance.create({
      data: { customerId: customer.id, serviceId: service.id, attendedAt: daysAgo(3) },
    });

    const rows = await findEligibleAttendances();
    const forCustomer = rows.filter((r) => r.customerPhone === "+5511900000003");

    expect(forCustomer).toHaveLength(0);

    // Se o atendimento mais recente também já venceu, só ele deve aparecer (não o antigo).
    await prisma.attendance.update({
      where: { id: recent.id },
      data: { attendedAt: daysAgo(12) },
    });

    const rowsAfter = await findEligibleAttendances();
    const forCustomerAfter = rowsAfter.filter((r) => r.customerPhone === "+5511900000003");

    expect(forCustomerAfter).toHaveLength(1);
    expect(forCustomerAfter[0].attendanceId).toBe(recent.id);
  });

  it("exclui quando a organização não está CONNECTED", async () => {
    const service = await createService(10);
    const customer = await createCustomer("+5511900000004");
    await prisma.attendance.create({
      data: { customerId: customer.id, serviceId: service.id, attendedAt: daysAgo(15) },
    });

    await prisma.organization.update({
      where: { id: DEFAULT_ORG_ID },
      data: { whatsappStatus: "PENDING" },
    });

    const rows = await findEligibleAttendances();

    expect(rows.filter((r) => r.customerPhone === "+5511900000004")).toHaveLength(0);
  });

  it("exclui quando o serviço está inativo", async () => {
    const service = await createService(10, false);
    const customer = await createCustomer("+5511900000005");
    await prisma.attendance.create({
      data: { customerId: customer.id, serviceId: service.id, attendedAt: daysAgo(15) },
    });

    const rows = await findEligibleAttendances();

    expect(rows.filter((r) => r.customerPhone === "+5511900000005")).toHaveLength(0);
  });
});

describe("runEligibilityCheck", () => {
  beforeEach(async () => {
    await prisma.attendance.deleteMany({ where: { service: { organizationId: DEFAULT_ORG_ID } } });
    await prisma.customer.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
    await prisma.service.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
    await prisma.organization.update({
      where: { id: DEFAULT_ORG_ID },
      data: { whatsappStatus: "CONNECTED" },
    });
    await dispatchQueue.obliterate({ force: true });
  });

  afterAll(async () => {
    await prisma.attendance.deleteMany({ where: { service: { organizationId: DEFAULT_ORG_ID } } });
    await prisma.customer.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
    await prisma.service.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
    await prisma.organization.update({
      where: { id: DEFAULT_ORG_ID },
      data: { whatsappStatus: "DISCONNECTED" },
    });
    await dispatchQueue.obliterate({ force: true });
    await dispatchQueue.close();
  });

  it("enfileira um job individual por atendimento elegível, com os dados corretos", async () => {
    const service = await createService(10);
    const customer = await createCustomer("+5511900000006");
    const attendance = await prisma.attendance.create({
      data: { customerId: customer.id, serviceId: service.id, attendedAt: daysAgo(15) },
    });

    const result = await runEligibilityCheck();

    expect(result.enqueued).toBe(1);

    const job = await dispatchQueue.getJob(attendance.id);
    expect(job).toBeDefined();
    expect(job?.data).toMatchObject({
      attendanceId: attendance.id,
      customerId: customer.id,
      customerPhone: "+5511900000006",
      serviceName: service.name,
      messageTemplate: service.messageTemplate,
    });
    // Truncamento de data (@db.Date) pode variar em +-1 dia dependendo do horário do teste.
    expect(job?.data.daysSinceAttended).toBeGreaterThanOrEqual(service.returnDays);
  });

  it("não enfileira nada quando não há clientes elegíveis", async () => {
    const result = await runEligibilityCheck();

    expect(result.enqueued).toBe(0);
  });
});
