/** Applies migrations to the test database (TEST_DATABASE_URL or the local default). */
import { execSync } from "node:child_process";

const url = process.env.TEST_DATABASE_URL ?? "postgresql://lumina@localhost:5433/lumina_test?schema=public";
execSync("npx prisma migrate deploy", { stdio: "inherit", env: { ...process.env, DATABASE_URL: url } });
