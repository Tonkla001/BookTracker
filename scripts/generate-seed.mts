// สร้างไฟล์ SQL ใน supabase/ จากข้อมูลใน src/data/sample.ts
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
  insert("series", series, ["id", "slug", "anilist_id", "title_th", "title_en", "title_jp", "author", "cover_url", "jp_volumes"]),
  insert("thai_editions", editions, ["id", "series_id", "publisher_id", "format", "status"]),
  insert("volumes", volumes, ["id", "edition_id", "number", "release_date", "price", "source_url"]),
  // ให้ id ที่สร้างใหม่ต่อจากข้อมูลชุดนี้
  ...["publishers", "series", "thai_editions", "volumes"].map(
    (t) => `select setval(pg_get_serial_sequence('${t}', 'id'), (select max(id) from ${t}));`,
  ),
].join("\n");

writeFileSync(new URL("../supabase/seed.sql", import.meta.url), sql + "\n");
// setup.sql = schema + admin + account + seed ในไฟล์เดียว วางใน SQL Editor แล้วกด Run ครั้งเดียวจบ
const schema = readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8");
const admin = readFileSync(new URL("../supabase/admin.sql", import.meta.url), "utf8");
const account = readFileSync(new URL("../supabase/account.sql", import.meta.url), "utf8");
writeFileSync(
  new URL("../supabase/setup.sql", import.meta.url),
  `-- สร้างอัตโนมัติจาก schema.sql + admin.sql + account.sql + seed.sql (npm run seed:generate) ห้ามแก้ไฟล์นี้โดยตรง\n\n${schema}\n${admin}\n${account}\n${sql}\n`,
);
// reseed.sql = ลบข้อมูลเดิมทั้งหมด (รวมข้อมูลติดตามของผู้ใช้) แล้วใส่ข้อมูลชุดนี้ใหม่ ใช้กับฐานข้อมูลที่สร้างตารางไว้แล้ว
writeFileSync(
  new URL("../supabase/reseed.sql", import.meta.url),
  `-- สร้างอัตโนมัติ (npm run seed:generate) ห้ามแก้ไฟล์นี้โดยตรง
-- ⚠️ ลบข้อมูลหนังสือ ข้อมูลติดตาม และเล่มที่ผู้ใช้มี ทั้งหมด แล้วใส่ข้อมูลจาก sample.ts ใหม่ (บัญชีผู้ใช้ไม่ถูกลบ)
truncate follows, owned_volumes, submissions, volumes, thai_editions, series, publishers restart identity cascade;

${sql}
`,
);

// real-data.sql = เพิ่ม/อัปเดตข้อมูลชุดนี้ในฐานข้อมูลที่ใช้งานอยู่ โดยไม่ลบอะไร
// จับคู่ด้วยชื่อสำนักพิมพ์ slug ของเรื่อง และเลขเล่ม จึงไม่ชนกับ id ที่มีอยู่ และข้อมูลติดตามของผู้ใช้ยังอยู่ครบ
const byId = <T extends { id: number }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));
const pubs = byId(publishers);
const sers = byId(series);
const eds = byId(editions);
const key = (editionId: number) => {
  const e = eds.get(editionId)!;
  return [sers.get(e.series_id)!.slug, pubs.get(e.publisher_id)!.name, e.format];
};
const rows = (list: unknown[][]) => list.map((r) => `  (${r.map(q).join(", ")})`).join(",\n");
const join = `join series s on s.slug = v.slug
join publishers p on p.name = v.publisher`;

const upsert = `-- สร้างอัตโนมัติจาก src/data/sample.ts (npm run seed:generate) ห้ามแก้ไฟล์นี้โดยตรง
-- เพิ่มหรืออัปเดตข้อมูลฉบับไทยจริงในฐานข้อมูลที่ใช้งานอยู่ ไม่ลบข้อมูลใด ๆ รันซ้ำได้
-- (ข้อมูลตัวอย่างเดิมยังอยู่ ถ้าจะลบให้รัน clear-sample.sql แยกต่างหาก)

begin;

insert into publishers (name, website) values
${rows(publishers.map((p) => [p.name, p.website ?? null]))}
on conflict (name) do update set website = coalesce(excluded.website, publishers.website);

insert into series (slug, anilist_id, title_th, title_en) values
${rows(series.map((s) => [s.slug, s.anilist_id ?? null, s.title_th, s.title_en ?? null]))}
on conflict (slug) do update set
  anilist_id = excluded.anilist_id,
  title_th   = excluded.title_th,
  title_en   = coalesce(excluded.title_en, series.title_en);

-- ฉบับไทย: เรื่อง + สำนักพิมพ์ + รูปแบบ ถือเป็นฉบับเดียวกัน
update thai_editions e set status = v.status
from (values
${rows(editions.map((e) => [...key(e.id), e.status]))}
) v(slug, publisher, format, status)
${join}
where e.series_id = s.id and e.publisher_id = p.id and e.format = v.format;

insert into thai_editions (series_id, publisher_id, format, status)
select s.id, p.id, v.format, v.status
from (values
${rows(editions.map((e) => [...key(e.id), e.status]))}
) v(slug, publisher, format, status)
${join}
where not exists (
  select 1 from thai_editions e where e.series_id = s.id and e.publisher_id = p.id and e.format = v.format
);

insert into volumes (edition_id, number, release_date, price, source_url)
select e.id, v.number, v.release_date::date, v.price, v.source_url
from (values
${rows(volumes.map((v) => [...key(v.edition_id), v.number, v.release_date, v.price ?? null, v.source_url ?? null]))}
) v(slug, publisher, format, number, release_date, price, source_url)
${join}
join thai_editions e on e.series_id = s.id and e.publisher_id = p.id and e.format = v.format
on conflict (edition_id, number) do update set
  release_date = excluded.release_date,
  price        = excluded.price,
  source_url   = excluded.source_url;

commit;

-- ตรวจผล: จำนวนเล่มของแต่ละฉบับ
select s.title_th, p.name as publisher, e.format, count(v.id) as volumes, max(v.release_date) as latest
from thai_editions e
join series s on s.id = e.series_id
join publishers p on p.id = e.publisher_id
left join volumes v on v.edition_id = e.id
group by s.title_th, p.name, e.format
order by p.name, s.title_th;
`;
writeFileSync(new URL("../supabase/real-data.sql", import.meta.url), upsert);
console.log("เขียน supabase/seed.sql, setup.sql, reseed.sql และ real-data.sql แล้ว");
