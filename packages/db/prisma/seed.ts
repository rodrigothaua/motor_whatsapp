import path from "node:path";
import { config } from "dotenv";

config({ path: path.resolve(import.meta.dirname, "../../../.env") });

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { DEFAULT_ORG_ID } from "../src/constants.js";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

try {
  const organization = await prisma.organization.upsert({
    where: { id: DEFAULT_ORG_ID },
    update: {},
    create: {
      id: DEFAULT_ORG_ID,
      name: "Organização Padrão (MVP)",
    },
  });

  console.log("Organização seedada:", organization);
} catch (e) {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
}

await prisma.$disconnect();
