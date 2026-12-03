// สร้างไฟล์ supabase/seed.sql จากข้อมูลตัวอย่างใน src/data/sample.ts
// รัน: npm run seed:generate
import { readFileSync, writeFileSync } from "node:fs";
import { editions, publishers, series, volumes } from "../src/data/sample.ts";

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
  insert("series", series, ["id", "slug", "title_th", "title_en", "title_jp", "author", "cover_url", "jp_volumes"]),
  insert("thai_editions", editions, ["id", "series_id", "publisher_id", "format", "status"]),
  insert("volumes", volumes, ["id", "edition_id", "number", "release_date", "price"]),
  // ให้ id ที่สร้างใหม่ต่อจากข้อมูลตัวอย่าง
  ...["publishers", "series", "thai_editions", "volumes"].map(
    (t) => `select setval(pg_get_serial_sequence('${t}', 'id'), (select max(id) from ${t}));`,
  ),
].join("\n");

writeFileSync(new URL("../supabase/seed.sql", import.meta.url), sql + "\n");
// setup.sql = schema + seed ในไฟล์เดียว วางใน SQL Editor แล้วกด Run ครั้งเดียวจบ
const schema = readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8");
writeFileSync(
  new URL("../supabase/setup.sql", import.meta.url),
  `-- สร้างอัตโนมัติจาก schema.sql + seed.sql (npm run seed:generate) ห้ามแก้ไฟล์นี้โดยตรง\n\n${schema}\n${sql}\n`,
);
console.log("เขียน supabase/seed.sql และ supabase/setup.sql แล้ว");
