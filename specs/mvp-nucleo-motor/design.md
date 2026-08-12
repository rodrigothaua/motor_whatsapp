# Design — MVP: Núcleo do Motor de Reengajamento

## Abordagem

Monorepo com três processos separados, alinhados à stack já definida no `README.md`:

- **`apps/api`** — servidor Fastify (TypeScript) expondo os endpoints REST de `/api/v1/*` (serviços, atendimentos, CSV, webhook, WhatsApp mock).
- **`apps/worker`** — processo Node separado que roda (a) o cron diário de elegibilidade e (b) o consumidor BullMQ que "dispara" as mensagens com delay randômico.
- **`apps/web`** — Next.js (App Router) + TypeScript + TailwindCSS, consumindo a API via REST, para as telas básicas da US8.

Um pacote compartilhado `packages/db` concentra o schema Prisma e o client gerado, importado tanto por `apps/api` quanto por `apps/worker` (evita duas fontes de verdade sobre o modelo de dados).

Organização única: um script de seed (`prisma/seed.ts`) cria a organização default na primeira execução (`npx prisma db seed`). Nenhum endpoint de autenticação é implementado neste MVP; todas as rotas operam implicitamente sobre essa organização seedada (resolvida por uma constante/env `DEFAULT_ORG_ID`, não por header ou sessão).

O envio real ao WhatsApp é isolado atrás de uma interface `WhatsappSender` com uma única implementação neste MVP: `MockWhatsappSender`, que loga a mensagem "enviada" e retorna sucesso determinístico (com um pequeno % de falha simulada configurável, para exercitar o caminho de erro do US7.4). Isso deixa a troca futura por Evolution API/Z-API restrita a uma nova implementação da interface, sem tocar no worker.

## Alternativas consideradas

| Opção | Prós | Contras | Decisão |
|---|---|---|---|
| Monolito Next.js (API routes + front no mesmo app) | Menos peças móveis, deploy único | Cron/worker de longa duração não cabem bem em API routes serverless; foge do stack já declarado no README | descartada — README já fixa Fastify separado e fila BullMQ, que pedem processo próprio |
| API (Fastify) + Worker + Web separados (escolhida) | Cron/worker roda como processo persistente; cada peça escala/depura isoladamente; bate com o stack do README | Mais um processo para subir localmente (docker-compose) | escolhida |
| Fila com delay fixo por job (BullMQ `delay` no enqueue) | Mais simples de implementar | `delay` no BullMQ é relativo ao momento do enqueue, não ao término do job anterior — não garante o intervalo *entre* envios consecutivos exigido no US7.1 | descartada — usar concorrência 1 + `sleep` randômico após cada job processado |
| Envio real via Evolution API já no MVP | Valida integração de ponta a ponta cedo | Fora do escopo combinado (US5 é mock); adiciona dependência externa antes de validar a lógica de negócio | descartada para este spec — ver `Fora de escopo` em `requirements.md` |

## Componentes afetados

Tudo é novo (projeto ainda não tem código, só o `README.md`):

- `packages/db/prisma/schema.prisma` — modelo de dados (Prisma).
- `packages/db/prisma/seed.ts` — seed da organização default.
- `apps/api/src/routes/services.ts` — US1.
- `apps/api/src/routes/attendances.ts` — US2 (manual).
- `apps/api/src/routes/attendances-import.ts` — US3 (CSV, usando `csv-parse`).
- `apps/api/src/routes/webhooks.ts` — US4.
- `apps/api/src/routes/whatsapp.ts` — US5 (connect/status + endpoint dev-only de force-connect).
- `apps/api/src/lib/phone.ts` — validação de telefone (E.164 simplificado).
- `apps/worker/src/cron/eligibility.ts` — US6 (query + enqueue).
- `apps/worker/src/queue/dispatchQueue.ts` — definição da fila BullMQ.
- `apps/worker/src/queue/dispatchWorker.ts` — US7 (consumidor, delay randômico, template).
- `apps/worker/src/whatsapp/WhatsappSender.ts` (interface) + `MockWhatsappSender.ts` — US5/US7.
- `apps/web/app/services/*` — US8.1.
- `apps/web/app/customers/*` — US8.2.
- `apps/web/app/whatsapp/*` — US8.3.
- `apps/web/app/import/*` — US8.4.

## Modelo de dados / contratos

### Schema (extensão do DDL do README)

```prisma
model Organization {
  id                  String   @id @default(uuid())
  name                String
  apiKey              String   @unique @default(uuid()) @map("api_key")
  whatsappInstanceId  String?  @map("whatsapp_instance_id")
  whatsappStatus      WhatsappStatus @default(DISCONNECTED) @map("whatsapp_status")
  createdAt           DateTime @default(now()) @map("created_at")
  services            Service[]
  customers           Customer[]

  @@map("organizations")
}

enum WhatsappStatus {
  DISCONNECTED
  PENDING
  CONNECTED
}

model Service {
  id               String   @id @default(uuid())
  organizationId   String   @map("organization_id")
  name             String
  returnDays       Int      @map("return_days")
  messageTemplate  String   @map("message_template")
  active           Boolean  @default(true)
  createdAt        DateTime @default(now()) @map("created_at")
  organization     Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  attendances      Attendance[]

  @@map("services")
}

model Customer {
  id               String   @id @default(uuid())
  organizationId   String   @map("organization_id")
  name             String
  phone            String
  createdAt        DateTime @default(now()) @map("created_at")
  organization     Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  attendances      Attendance[]

  @@unique([organizationId, phone])
  @@map("customers")
}

model Attendance {
  id               String    @id @default(uuid())
  customerId       String    @map("customer_id")
  serviceId        String    @map("service_id")
  attendedAt       DateTime  @map("attended_at") @db.Date
  lastNotifiedAt   DateTime? @map("last_notified_at")
  createdAt        DateTime  @default(now()) @map("created_at")
  customer         Customer  @relation(fields: [customerId], references: [id], onDelete: Cascade)
  service          Service   @relation(fields: [serviceId], references: [id], onDelete: Cascade)
  dispatchLogs     DispatchLog[]

  @@map("attendances")
}

model DispatchLog {
  id            String    @id @default(uuid())
  attendanceId  String    @map("attendance_id")
  status        String    // 'SUCCESS' | 'FAILED'
  errorMessage  String?   @map("error_message")
  sentAt        DateTime  @default(now()) @map("sent_at")
  attendance    Attendance @relation(fields: [attendanceId], references: [id], onDelete: Cascade)

  @@map("dispatch_logs")
}
```

`DispatchLog` é novo em relação ao DDL do README — cobre US7.5 (auditoria mínima de tentativas de envio). `apiKey` em `organizations` cobre US4 (autenticação de webhook).

### Contratos de API

```
POST /api/v1/services
  body: { name: string, returnDays: number, messageTemplate: string }
  201: { id, name, returnDays, messageTemplate, active, warnings?: string[] }
  400: { error: "return_days deve ser maior que zero" }

GET /api/v1/services
  200: { services: Service[] }

PATCH /api/v1/services/:id
  body: { name?, returnDays?, messageTemplate?, active? }
  200: Service

POST /api/v1/attendances
  body: { customer: { name: string, phone: string }, serviceId: string, attendedAt: string (ISO date) }
  201: { attendanceId, customerId }
  400/404: { error }

POST /api/v1/attendances/import-csv
  multipart file, colunas: customer_name, customer_phone, service_name, attended_at
  200: { totalRows, successCount, errors: [{ row: number, reason: string }] }

POST /api/v1/webhooks/attendance
  header: X-Api-Key
  body: { customerName, customerPhone, serviceId? | serviceName?, attendedAt }
  201: { attendanceId }
  401: { error: "API key inválida" }
  400: { error, missingFields: string[] }

POST /api/v1/whatsapp/connect
  200: { status: "PENDING", qrCodeStub: string }

GET /api/v1/whatsapp/status
  200: { status: "DISCONNECTED" | "PENDING" | "CONNECTED" }

POST /api/v1/whatsapp/mock-connect   (dev-only, 404 em produção)
  200: { status: "CONNECTED" }

GET /api/v1/customers   (adicionado na task 15 — não previsto originalmente neste design;
                          necessário para US8.2, que pedia a tela de clientes sem ter
                          endpoint de leitura correspondente)
  200: { customers: [{ customerId, customerName, customerPhone, serviceId, serviceName,
                        returnDays, attendedAt, lastNotifiedAt, daysSinceAttended,
                        daysRemaining, eligible }] }
  Uma linha por (cliente, serviço) considerando apenas o atendimento mais recente —
  mesma lógica de "mais recente por serviço" da query de elegibilidade (US6.2), mas
  sem os filtros de active/whatsapp_status/last_notified_at (é uma visão informativa
  para o admin, não a fila de disparo).
```

### Query de elegibilidade

Reaproveita a query já validada em `README.md` (seção "Lógica do Cron Job"), executada pelo `apps/worker` via Prisma `$queryRaw`, adicionando o filtro de `services.active = true` (US1.5) que faltava no SQL original do README.

## Estratégia de teste

- **Unitário** (`apps/api`, `apps/worker` — Vitest): validação de payload de serviço (US1.2/1.3), validação de telefone (US2.3), parsing e tratamento de erro linha-a-linha do CSV (US3.2/3.3), substituição de tags do template (US7.2), lógica de delay randômico do worker (com `vi.useFakeTimers`), `MockWhatsappSender` (sucesso/falha).
- **Integração** (`apps/api` — Vitest + Supertest, banco de teste via Docker/Testcontainers ou schema Postgres dedicado): cada endpoint da seção "Contratos de API", incluindo autenticação de webhook (US4.2) e status 404 para `mock-connect` fora de dev.
- **Integração da query de elegibilidade** (`apps/worker`): seed de cenários (cliente elegível, cliente notificado há < 15 dias, cliente com atendimento mais novo que zera o anterior, organização desconectada) validando cada critério do US6 isoladamente.
- **E2E manual** (não automatizado neste MVP): fluxo completo via telas do US8 — cadastrar serviço, importar CSV, forçar conexão WhatsApp, rodar cron manualmente, conferir `dispatch_logs`.
- Fora do escopo de teste: carga/performance da fila, comportamento sob falha real de rede do WhatsApp (não existe rede real neste MVP).

## Riscos e pontos em aberto

- **Delay sequencial global vs. por organização:** a implementação com concorrência 1 serializa o envio entre *todas* as organizações. Para o MVP (uma organização) isso é irrelevante, mas se o sistema crescer para múltiplas orgs simultâneas, o anti-bloqueio precisa ser por instância de WhatsApp, não global — registrar como ponto a revisitar no próximo spec (multi-tenant real).
- **Agendamento do cron:** decidir entre `node-cron` dentro do `apps/worker` (mais simples, mas depende do processo ficar sempre de pé) ou BullMQ *repeatable job* (mais consistente com a fila já usada). Proposta: usar BullMQ repeatable job para não depender de um scheduler externo — a confirmar na task correspondente.
- **Formato de telefone:** README não especifica DDI. Assumir formato E.164 simplificado (`+55DDDNÚMERO`) e validar com regex; se o negócio precisar de números sem `+55`, ajustar na task de validação.
- **Testcontainers/Docker para testes de integração:** requer Docker disponível no ambiente de desenvolvimento/CI; se não houver, cair para um Postgres local de teste via `docker-compose.test.yml`.
- **Banco de produção (Supabase):** dev local continua no Postgres via docker-compose; produção usa Supabase. `DATABASE_URL` aponta pro pooler em modo *transaction* (porta 6543, `pgbouncer=true`) — usado pelo runtime da app. `DIRECT_URL` aponta pro pooler em modo *session* (porta 5432) — usado só por `prisma migrate` (precisa de lock consultivo, que o modo transaction não suporta). Prisma 7 removeu `directUrl` do `schema.prisma`; a resolução agora é feita em `packages/db/prisma.config.ts` via `DIRECT_URL ?? DATABASE_URL`. Em dev local as duas variáveis apontam pro mesmo Postgres (sem pooler, sem diferença). Valores reais ficam em `.env.production` (gitignored); template em `.env.production.example`. **Pendente:** a rede usada nesta sessão bloqueia conexão direta ao Postgres (IPv6 indisponível na conexão direta; firewall reseta o protocolo Postgres mesmo via pooler/IPv4) — a migration inicial ainda não foi aplicada no Supabase real. Precisa ser rodada (`prisma migrate deploy` em `packages/db`) de uma rede sem esse bloqueio, ou via SQL Editor do Supabase, ou via MCP do Supabase depois de autenticado.
