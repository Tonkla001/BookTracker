// สร้างไฟล์ supabase/seed.sql จากข้อมูลตัวอย่างใน src/data/sample.ts
// รัน: npm run seed:generate
import { writeFileSync } from "node:fs";
import { editions, publishers, series, volumes } from "../src/data/sample.ts";
import { migrationFiles, readMigration } from "./local-db.mts";

const q = (v: unknown): string => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "number") return String(v);
  return `'${String(v).replaceAll("'", "''")}'`;
};

function insert(table: string, rows: object[], cols: string[]): string {
  const values = rows
    .map((r) => `  (${cols.map((c) => q((r as Record<string, unknown>)[c])).join(", ")})`)
    .join(",\n");
  return `insert into ${table} (${cols.join(", ")}) overriding system value values\n${values};\n`;
}

const sql = [
  "-- สร้างอัตโนมัติจาก src/data/sample.ts ห้ามแก้ไฟล์นี้โดยตรง",
  insert("publishers", publishers, ["id", "name", "website"]),
  insert("series", series, ["id", "slug", "anilist_id", "title_th", "title_en", "title_jp", "author", "cover_url", "jp_volumes"]),
  insert("thai_editions", editions, ["id", "series_id", "publisher_id", "format", "status", "announced_on", "announcement_url"]),
  insert("volumes", volumes, ["id", "edition_id", "number", "release_date", "price"]),
  // ให้ id ที่สร้างใหม่ต่อจากข้อมูลตัวอย่าง
  ...["publishers", "series", "thai_editions", "volumes"].map(
    (t) => `select setval(pg_get_serial_sequence('${t}', 'id'), (select max(id) from ${t}));`,
  ),
].join("\n");

writeFileSync(new URL("../supabase/seed.sql", import.meta.url), sql + "\n");
// setup.sql = migrations ทั้งหมดตามลำดับ + seed ในไฟล์เดียว สำหรับฐานข้อมูลใหม่ วางใน SQL Editor แล้วกด Run ครั้งเดียวจบ
const migrations = migrationFiles().map((f) => `-- ===== supabase/migrations/${f} =====\n${readMigration(f)}`);
writeFileSync(
  new URL("../supabase/setup.sql", import.meta.url),
  `-- สร้างอัตโนมัติจาก supabase/migrations/* + seed.sql (npm run seed:generate) ห้ามแก้ไฟล์นี้โดยตรง
-- สำหรับฐานข้อมูลใหม่เท่านั้น ฐานข้อมูลที่มีตารางแล้วให้รันเฉพาะ migration ที่ยังไม่ได้รัน (npm run check:supabase บอกได้)

${migrations.join("\n")}
${sql}
`,
);
// reseed.sql = ลบข้อมูลเดิมทั้งหมด (รวมข้อมูลติดตามของผู้ใช้) แล้วใส่ข้อมูลตัวอย่างใหม่ ใช้กับฐานข้อมูลที่สร้างตารางไว้แล้ว
writeFileSync(
  new URL("../supabase/reseed.sql", import.meta.url),
  `-- สร้างอัตโนมัติ (npm run seed:generate) ห้ามแก้ไฟล์นี้โดยตรง
-- ⚠️ ลบข้อมูลหนังสือ ข้อมูลติดตาม และเล่มที่ผู้ใช้มี ทั้งหมด แล้วใส่ข้อมูลตัวอย่างใหม่ (บัญชีผู้ใช้ไม่ถูกลบ)
truncate follows, owned_volumes, submissions, volumes, thai_editions, series, publishers restart identity cascade;

${sql}
`,
);
console.log("เขียน supabase/seed.sql, setup.sql และ reseed.sql แล้ว");
