import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import type { PGlite } from "@electric-sql/pglite";

type Sql = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<Record<string, any>[]>;

// `next dev` without DATABASE_URL: a throwaway Postgres saved in .pglite/, so signing works locally.
// Kept on globalThis so hot reloads reuse the one open database.
const g = globalThis as { localPond?: Promise<PGlite> };
const localSql: Sql = async (strings, ...values) => {
  g.localPond ??= import("@electric-sql/pglite").then(async ({ PGlite }) => {
    const pg = new PGlite("./.pglite");
    await pg.exec(readFileSync("db/schema.sql", "utf8"));
    return pg;
  });
  return (await (await g.localPond).sql<Record<string, unknown>>(strings, ...values)).rows;
};

// Created per call so builds and pages without DATABASE_URL fail only when they query.
export const db = (): Sql =>
  !process.env.DATABASE_URL && process.env.NODE_ENV === "development" ? localSql : (neon(process.env.DATABASE_URL!) as Sql);
