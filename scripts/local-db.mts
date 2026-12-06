// ฐานข้อมูล PostgreSQL จำลองในหน่วยความจำ (PGlite) ที่สร้างจาก supabase/migrations
// ใช้ในเทสต์ SQL (npm run test:sql) และใน npm run check:supabase เพื่อเทียบกับฐานข้อมูลจริง
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";

const MIGRATIONS = new URL("../supabase/migrations/", import.meta.url);

/** ชื่อไฟล์ migration เรียงตามลำดับที่ต้องรัน */
export function migrationFiles(): string[] {
  return readdirSync(MIGRATIONS)
    .filter((f) => /^\d{4}_[\w-]+\.sql$/.test(f))
    .sort();
}

export function readMigration(file: string): string {
  return readFileSync(new URL(file, MIGRATIONS), "utf8");
}

// ส่วนที่ Supabase มีให้อยู่แล้ว ย่อให้เหลือเท่าที่ migrations ใช้:
// role ของ API, ตาราง auth.users และ auth.uid()/auth.jwt() ที่อ่าน JWT จาก request.jwt.claims แบบเดียวกับ PostgREST
// default privileges ให้สิทธิ์ตารางใหม่แก่ anon/authenticated แบบโปรเจกต์ Supabase รุ่นเดิม (กรณีที่ RLS ต้องกันเองทั้งหมด)
const SUPABASE_STUB = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create table auth.users (
  id           uuid primary key,
  email        text,
  is_anonymous boolean not null default false,
  created_at   timestamptz not null default now()
);
create function auth.jwt() returns jsonb language sql stable
  as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable
  as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant execute on all functions in schema auth to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`;

/**
 * สร้างฐานข้อมูลใหม่แล้วรัน migrations ทั้งหมด
 * patch: แก้ SQL ของ migration ก่อนรัน (ใช้จำลองฐานข้อมูลที่ไม่ตรงกับ repo)
 */
/** ฐานข้อมูลเปล่าที่มีแค่ส่วนของ Supabase (ยังไม่มีตารางของแอป) */
export async function emptySupabaseDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  return db;
}

export async function createLocalDb(options: { patch?: (file: string, sql: string) => string } = {}): Promise<PGlite> {
  const db = await emptySupabaseDb();
  for (const file of migrationFiles()) {
    const sql = readMigration(file);
    try {
      await db.exec(options.patch ? options.patch(file, sql) : sql);
    } catch (e) {
      throw new Error(`รัน ${file} ไม่ผ่าน: ${(e as Error).message}`);
    }
  }
  return db;
}

export type FingerprintRow = { item: string; hash: string };

export async function fingerprint(db: PGlite): Promise<FingerprintRow[]> {
  return (await db.query<FingerprintRow>("select item, hash from public.schema_fingerprint()")).rows;
}

export type SchemaDiff = { item: string; problem: "missing" | "different" | "extra" }[];

/** เทียบลายนิ้วมือของฐานข้อมูลจริงกับที่ควรเป็นตาม migrations */
export function diffFingerprints(expected: FingerprintRow[], actual: FingerprintRow[]): SchemaDiff {
  const want = new Map(expected.map((r) => [r.item, r.hash]));
  const have = new Map(actual.map((r) => [r.item, r.hash]));
  const diff: SchemaDiff = [];
  for (const [item, hash] of want) {
    if (!have.has(item)) diff.push({ item, problem: "missing" });
    else if (have.get(item) !== hash) diff.push({ item, problem: "different" });
  }
  for (const item of have.keys()) if (!want.has(item)) diff.push({ item, problem: "extra" });
  return diff.sort((a, b) => a.item.localeCompare(b.item));
}

/** migration ล่าสุดที่พูดถึงสิ่งนี้ (ไฟล์ 0002 เป็นต้นไปรันซ้ำได้) ใช้เป็นคำแนะนำว่าควรรันไฟล์ไหน */
export function migrationFor(item: string): string | null {
  // "function reject_submission(...)" → reject_submission, "column volumes.source_url" → source_url,
  // "policy submissions "submit own"" → submit own
  const name = item.match(/"(.+)"$/)?.[1] ?? item.replace(/^\w+ /, "").replace(/\(.*$/, "").split(".").at(-1)!;
  const files = migrationFiles().filter((f) => readMigration(f).includes(name));
  return files.at(-1) ?? null;
}
