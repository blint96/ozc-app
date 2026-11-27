// REQ-OPS-024: testy używają osobnej bazy (TEST_DATABASE_URL → ozc_test).
import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd(), false, { info: () => {}, error: console.error });
if (!process.env.TEST_DATABASE_URL) throw new Error("Brak TEST_DATABASE_URL w .env");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.UPLOAD_DIR = process.env.TEST_UPLOAD_DIR ?? "./data/test-uploads";
process.env.SMTP_HOST = ""; // e-maile wyłączone domyślnie; testy ADM włączają je jawnie
