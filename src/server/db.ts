import { PrismaClient, Prisma } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db: PrismaClient =
  globalForPrisma.prisma ?? new PrismaClient({ log: process.env.PRISMA_LOG ? ["query"] : ["error"] });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

/** Klient lub klient transakcyjny — funkcje domenowe przyjmują dowolny z nich. */
export type Db = PrismaClient | Prisma.TransactionClient;
export type { Prisma };
