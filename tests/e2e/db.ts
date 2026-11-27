import { PrismaClient } from "@prisma/client";
import { e2eEnv } from "../../playwright.config";

/** Bezpośredni dostęp do bazy E2E (przygotowanie danych w testach). */
export const edb = new PrismaClient({ datasources: { db: { url: e2eEnv.DATABASE_URL } } });
