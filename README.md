# 🚀 Motor de Reengajamento por WhatsApp (Micro-SaaS)

Sistema inteligente e enxuto de automação para reconquista e retenção de clientes em negócios de serviços locais (barbearias, estéticas, clínicas, personal trainers). O software monitora o histórico de atendimentos e dispara mensagens personalizadas via WhatsApp quando o cliente atinge o prazo ideal de retorno.

---

## 📌 Sumário
- [Visão Geral](#-visão-geral)
- [Funcionalidades Principais](#-funcionalidades-principais)
- [Stack Tecnológica](#-stack-tecnológica)
- [Arquitetura e Modelo de Dados](#-arquitetura-e-modelo-de-dados)
- [Endpoints da API](#-endpoints-da-api)
- [Lógica do Cron Job & Regras de Anti-Bloqueio](#-lógica-do-cron-job--regras-de-anti-bloqueio)
- [Instalação e Configuração](#-instalação-e-configuração)
- [Estratégia de Monetização](#-estratégia-de-monetização)

---

## 💡 Visão Geral

Grande parte dos estabelecimentos locais perde receita de forma recorrente simplesmente porque não acompanha o ciclo de retorno dos seus clientes. O **Motor de Reengajamento por WhatsApp** roda em paralelo aos sistemas existentes do estabelecimento (sem necessidade de substituição), agregando valor imediato ao aumentar a taxa de retenção e faturamento.

### Fluxo de Funcionamento:
```
[Cadastro do Cliente/Atendimento] ──> [Regra de Disparo] ──> [Cron Job Diário] ──> [Mensagem no WhatsApp]
     (CSV / Webhook / Form)             (Ex: 25 dias sem vir)    (Busca Elegíveis)        (Personalizada com Delay)
```

---

## ✨ Funcionalidades Principais

- 🏢 **Multi-tenant / Gestão por Organização:** Isolamento completo de dados por empresa cadastrada.
- 🔗 **Conexão Simples com WhatsApp:** Conectividade via QR Code utilizando APIs de WhatsApp (Evolution API / Z-API).
- ⚙️ **Regras Configuráveis por Serviço:** Definição de prazo em dias para retorno (`return_days`) e templates dinâmicos de mensagem.
- 📥 **Importação Flexível de Dados:** Suporte a upload de planilhas CSV, inserção manual ou integração via Webhook REST.
- 🤖 **Worker Automático Anti-Bloqueio:** Algoritmo que agenda envios com intervalos randômicos (15s a 45s) para evitar detecção de spam.
- 📊 **Dashboard de Performance:** Métricas de mensagens enviadas, clientes em risco de evasão e projeção de faturamento retido.

---

## 🛠 Stack Tecnológica

- **Front-end:** React / Next.js, TypeScript, TailwindCSS
- **Back-end:** Node.js (Fastify ou Express), TypeScript
- **Banco de Dados:** PostgreSQL (Supabase / Prisma ORM)
- **Fila & Agendamento:** Redis + BullMQ / QStash, Cron Job
- **Integração WhatsApp:** Evolution API / Z-API

---

## 🗄 Arquitetura e Modelo de Dados

### Diagrama Entidade-Relacionamento (ERD)

```
+-------------------+       +-------------------+       +--------------------+
|   organizations   | 1───N |     services      | 1───N |     customers      |
+-------------------+       +-------------------+       +--------------------+
| id (PK)           |       | id (PK)           |       | id (PK)            |
| name              |       | organization_id   |       | organization_id    |
| whatsapp_instance |       | name              |       | name               |
| api_key           |       | return_days       |       | phone              |
+-------------------+       | message_template  |       +--------------------+
                            +-------------------+                  │
                                                                   │ 1
                                                                   │
                                                                   │ N
                                                        +--------------------+
                                                        |    attendances     |
                                                        +--------------------+
                                                        | id (PK)            |
                                                        | customer_id        |
                                                        | service_id         |
                                                        | attended_at        |
                                                        | last_notified_at   |
                                                        +--------------------+
```

### Script DDL (PostgreSQL)

```sql
-- 1. Tabela de Empresas/Organizações
CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  whatsapp_instance_id VARCHAR(255),
  whatsapp_status VARCHAR(50) DEFAULT 'DISCONNECTED',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Tabela de Serviços e Regras de Retorno
CREATE TABLE services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  return_days INT NOT NULL,
  message_template TEXT NOT NULL,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Tabela de Clientes Finais
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(organization_id, phone)
);

-- 4. Tabela de Histórico de Atendimentos
CREATE TABLE attendances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
  service_id UUID REFERENCES services(id) ON DELETE CASCADE,
  attended_at DATE NOT NULL,
  last_notified_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

---

## 🔌 Endpoints da API

### Autenticação & WhatsApp
- `POST /api/v1/auth/register` — Cadastra uma nova organização.
- `POST /api/v1/whatsapp/connect` — Solicita QR Code para pareamento com WhatsApp.
- `GET /api/v1/whatsapp/status` — Retorna o status de conexão da instância do WhatsApp.

### Gestão de Serviços
- `GET /api/v1/services` — Lista todos os serviços e regras ativas.
- `POST /api/v1/services` — Cria ou atualiza um serviço com template e `return_days`.

### Entrada de Dados (Atendimentos)
- `POST /api/v1/attendances` — Registra um novo atendimento individual.
- `POST /api/v1/attendances/import-csv` — Processa importação em lote via arquivo `.csv`.
- `POST /api/v1/webhooks/attendance` — Recebe eventos de atendimento via Webhook (API Key).

---

## ⏱ Lógica do Cron Job & Regras de Anti-Bloqueio

### Query SQL de Busca de Clientes Elegíveis

O Worker executa a seguinte query diariamente:

```sql
SELECT 
  c.id AS customer_id,
  c.name AS customer_name,
  c.phone AS customer_phone,
  s.message_template,
  s.return_days,
  a.id AS attendance_id,
  a.attended_at,
  o.whatsapp_instance_id
FROM attendances a
JOIN customers c ON a.customer_id = c.id
JOIN services s ON a.service_id = s.id
JOIN organizations o ON c.organization_id = o.id
WHERE 
  (CURRENT_DATE - a.attended_at) >= s.return_days
  AND NOT EXISTS (
    SELECT 1 FROM attendances a2 
    WHERE a2.customer_id = c.id 
    AND a2.attended_at > a.attended_at
  )
  AND (a.last_notified_at IS NULL OR a.last_notified_at < NOW() - INTERVAL '15 days')
  AND o.whatsapp_status = 'CONNECTED';
```

### Mecanismo de Envio
1. As mensagens elegíveis são inseridas em uma fila do **BullMQ / Redis**.
2. O consumidor processa cada item aplicando um **delay aleatório de 15 a 45 segundos** entre os disparos.
3. Substituição dinâmica de tags: `{nome}`, `{servico}`, `{dias}`.
4. Registro de `last_notified_at` na tabela `attendances` após envio bem-sucedido.

---

## ⚙️ Instalação e Configuração

### Pré-requisitos
- Node.js (v18+)
- PostgreSQL (v14+)
- Redis (para gerenciamento de filas)

### Passo a Passo

```bash
# 1. Clonar o repositório
git clone https://github.com/seu-usuario/motor-reengajamento-whatsapp.git
cd motor-reengajamento-whatsapp

# 2. Instalar dependências
npm install

# 3. Configurar variáveis de ambiente (.env)
cp .env.example .env

# Exemplo de .env:
# DATABASE_URL="postgresql://user:password@localhost:5432/reengagement_db"
# REDIS_URL="redis://localhost:6379"
# EVOLUTION_API_URL="https://api.suaevolution.com"
# EVOLUTION_API_KEY="seu_token_aqui"

# 4. Rodar as migrações do banco
npx prisma migrate dev

# 5. Iniciar o servidor em modo de desenvolvimento
npm run dev
```

---

## 💰 Estratégia de Monetização

- **Plano Starter (R$ 49/mês):** Até 300 disparos/mês.
- **Plano Pro (R$ 89/mês):** Até 1.000 disparos/mês + regras avançadas + relatórios.
- **Plano Agência / White Label (R$ 199/mês):** Gestão de múltiplos clientes/estabelecimentos na mesma conta.
