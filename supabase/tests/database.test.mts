// เทสต์ SQL: รัน supabase/migrations ในฐานข้อมูลจำลอง (PGlite) แล้วทดสอบสิทธิ์และฟังก์ชันด้วย role เดียวกับที่เว็บใช้จริง
// รัน: npm run test:sql
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import {
  createLocalDb,
  diffFingerprints,
  emptySupabaseDb,
  fingerprint,
  migrationFiles,
  migrationFor,
  readMigration,
} from "../../scripts/local-db.mts";

const ADMIN = "00000000-0000-0000-0000-0000000000a1";
const USER = "00000000-0000-0000-0000-0000000000b1";
const OTHER = "00000000-0000-0000-0000-0000000000b2";
const GUEST = "00000000-0000-0000-0000-0000000000c1";

type Who = { role: "anon" } | { role: "authenticated"; sub: string; anonymous?: boolean };
const anon: Who = { role: "anon" };
const user = (sub: string, anonymous = false): Who => ({ role: "authenticated", sub, anonymous });

let db: PGlite;

/** รันคำสั่งในชื่อ role ของ Supabase พร้อม JWT แบบเดียวกับที่ PostgREST ตั้งให้ แล้วกลับเป็น postgres */
async function as<T>(who: Who, fn: () => Promise<T>): Promise<T> {
  const claims = who.role === "anon" ? { role: "anon" } : { role: "authenticated", sub: who.sub, is_anonymous: who.anonymous ?? false };
  await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify(claims)]);
  await db.exec(`set role ${who.role}`);
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claims', '', false)");
  }
}

/** เรียกฟังก์ชันด้วยชื่อพารามิเตอร์แบบที่ supabase.rpc() ส่งผ่าน PostgREST */
async function rpc(who: Who, fn: string, args: Record<string, unknown>) {
  const names = Object.keys(args);
  const call = names.map((n, i) => `${n} := $${i + 1}`).join(", ");
  return as(who, () => db.query(`select * from public.${fn}(${call})`, Object.values(args)));
}

async function pending(volume: number, by = USER): Promise<number> {
  const r = await db.query<{ id: number }>(
    "insert into submissions (user_id, edition_id, volume_number, release_date, price, source_url, note) values ($1, 1, $2, '2027-01-15', 95, 'https://example.com/post', 'ข้อความจากผู้ส่ง') returning id",
    [by, volume],
  );
  return r.rows[0].id;
}

async function count(sql: string, params: unknown[] = []): Promise<number> {
  return Number((await db.query<{ n: number }>(`select count(*)::int as n from (${sql}) x`, params)).rows[0].n);
}

before(async () => {
  db = await createLocalDb();
  await db.exec(`
    insert into auth.users (id, email, is_anonymous) values
      ('${ADMIN}', 'admin@example.com', false), ('${USER}', 'user@example.com', false),
      ('${OTHER}', 'other@example.com', false), ('${GUEST}', null, true);
    insert into admins values ('${ADMIN}');
    insert into publishers (name) values ('สำนักพิมพ์ทดสอบ');
    insert into series (slug, title_th) values ('test', 'เรื่องทดสอบ');
    insert into thai_editions (series_id, publisher_id, format) values (1, 1, 'manga');
    insert into volumes (edition_id, number, release_date, price) values (1, 1, '2026-01-01', 90);
  `);
});

describe("คนที่ไม่ได้ล็อกอิน", () => {
  test("อ่านข้อมูลหนังสือได้", async () => {
    const r = await as(anon, () => db.query("select title_th from series"));
    assert.deepEqual(r.rows, [{ title_th: "เรื่องทดสอบ" }]);
  });

  test("เขียนข้อมูลผู้ใช้ ส่งคำขอ หรือเพิ่มสำนักพิมพ์ไม่ได้", async () => {
    await assert.rejects(as(anon, () => db.query(`insert into follows (user_id, edition_id) values ('${USER}', 1)`)));
    await assert.rejects(
      as(anon, () => db.query(`insert into submissions (user_id, edition_id, volume_number, source_url) values ('${USER}', 1, 2, 'https://a.b')`)),
    );
    await assert.rejects(as(anon, () => db.query("insert into publishers (name) values ('x')")));
  });

  test("เห็นคำขอของคนอื่นไม่ได้ และเรียกฟังก์ชันแอดมินไม่ได้", async () => {
    const id = await pending(30);
    assert.equal(await as(anon, () => count("select 1 from submissions")), 0);
    await assert.rejects(rpc(anon, "approve_submission", { submission_id: id }), /permission denied/);
    await assert.rejects(rpc(anon, "reject_submission", { submission_id: id }), /permission denied/);
    await assert.rejects(rpc(anon, "delete_my_account", {}), /permission denied/);
  });
});

describe("ผู้ใช้ทั่วไป", () => {
  test("ติดตามเรื่องได้เฉพาะในชื่อตัวเอง", async () => {
    await as(user(USER), () => db.query(`insert into follows (user_id, edition_id) values ('${USER}', 1)`));
    await assert.rejects(as(user(USER), () => db.query(`insert into follows (user_id, edition_id) values ('${OTHER}', 1)`)));
    assert.equal(await as(user(OTHER), () => count("select 1 from follows")), 0);
  });

  test("ส่งคำขอได้เฉพาะสถานะรอตรวจ และเห็นแค่ของตัวเอง", async () => {
    await as(user(USER), () =>
      db.query("insert into submissions (edition_id, volume_number, source_url) values (1, 40, 'https://example.com/40')"),
    );
    await assert.rejects(
      as(user(USER), () =>
        db.query("insert into submissions (edition_id, volume_number, source_url, status) values (1, 41, 'https://example.com/41', 'approved')"),
      ),
      /row-level security/,
    );
    assert.equal(await as(user(OTHER), () => count("select 1 from submissions where volume_number = 40")), 0);
    assert.equal(await as(user(USER), () => count("select 1 from submissions where volume_number = 40")), 1);
  });

  test("บัญชีทดลองส่งคำขอไม่ได้", async () => {
    await assert.rejects(
      as(user(GUEST, true), () =>
        db.query("insert into submissions (edition_id, volume_number, source_url) values (1, 42, 'https://example.com/42')"),
      ),
      /row-level security/,
    );
  });

  test("อนุมัติ ไม่อนุมัติ และเพิ่มสำนักพิมพ์ไม่ได้", async () => {
    const id = await pending(43);
    await assert.rejects(rpc(user(USER), "approve_submission", { submission_id: id }), /admin only/);
    await assert.rejects(rpc(user(USER), "reject_submission", { submission_id: id }), /admin only/);
    await assert.rejects(as(user(USER), () => db.query("insert into publishers (name) values ('ไม่ควรเข้า')")), /row-level security/);
  });
});

describe("แอดมิน", () => {
  // เคยพังบนเว็บจริง: column reference "note" is ambiguous (ฟังก์ชันในฐานข้อมูลเป็นรุ่นที่เขียน note เฉย ๆ)
  test("ไม่อนุมัติพร้อมข้อความ ด้วยการเรียกแบบเดียวกับเว็บ", async () => {
    const id = await pending(50);
    await rpc(user(ADMIN), "reject_submission", { submission_id: id, note: "  ลิงก์ไม่ใช่ประกาศของสำนักพิมพ์ " });
    const r = await db.query("select status, review_note, note from submissions where id = $1", [id]);
    assert.deepEqual(r.rows, [{ status: "rejected", review_note: "ลิงก์ไม่ใช่ประกาศของสำนักพิมพ์", note: "ข้อความจากผู้ส่ง" }]);
    await assert.rejects(rpc(user(ADMIN), "reject_submission", { submission_id: id, note: null }), /is not pending/);
  });

  test("อนุมัติแล้วได้เล่มใหม่ และอัปเดตเล่มเดิมโดยไม่ลบวันที่ที่มีอยู่", async () => {
    const id = await pending(51);
    await rpc(user(ADMIN), "approve_submission", { submission_id: id, note: "" });
    const vol = await db.query("select release_date::text, price::int from volumes where edition_id = 1 and number = 51");
    assert.deepEqual(vol.rows, [{ release_date: "2027-01-15", price: 95 }]);
    assert.deepEqual((await db.query("select status, review_note from submissions where id = $1", [id])).rows, [
      { status: "approved", review_note: null },
    ]);

    // คำขอเล่ม 1 ที่ไม่บอกวันที่ ต้องไม่ลบวันที่เดิมของเล่ม 1
    const noDate = (
      await db.query<{ id: number }>(
        `insert into submissions (user_id, edition_id, volume_number, price, source_url) values ('${USER}', 1, 1, 99, 'https://example.com/1') returning id`,
      )
    ).rows[0].id;
    await rpc(user(ADMIN), "approve_submission", { submission_id: noDate });
    assert.deepEqual((await db.query("select release_date::text, price::int from volumes where edition_id = 1 and number = 1")).rows, [
      { release_date: "2026-01-01", price: 99 },
    ]);
  });

  test("แก้และลบเล่มได้ เห็นจำนวนคนที่มีเล่มนั้น ส่วนคนอื่นแก้หรือลบไม่ได้", async () => {
    const vol = (
      await db.query<{ id: number }>("insert into volumes (edition_id, number, release_date, price) values (1, 60, '2026-05-01', 100) returning id")
    ).rows[0].id;
    await db.query("insert into owned_volumes (user_id, volume_id) values ($1, $2)", [USER, vol]);

    // ผู้ใช้ทั่วไป: RLS ไม่ให้เห็นแถวที่จะแก้/ลบ จึงไม่มีแถวไหนถูกแตะ (ไม่ใช่ error)
    for (const who of [user(USER), anon]) {
      const upd = await as(who, () => db.query("update volumes set price = 1 where id = $1", [vol])).catch((e) => e);
      const del = await as(who, () => db.query("delete from volumes where id = $1", [vol])).catch((e) => e);
      assert.ok(upd instanceof Error || upd.affectedRows === 0);
      assert.ok(del instanceof Error || del.affectedRows === 0);
    }
    assert.deepEqual((await rpc(user(USER), "volume_owner_counts", { for_edition: 1 })).rows, []);
    await assert.rejects(rpc(anon, "volume_owner_counts", { for_edition: 1 }), /permission denied/);

    // แอดมิน
    const counts = await rpc(user(ADMIN), "volume_owner_counts", { for_edition: 1 });
    assert.ok(counts.rows.some((r) => JSON.stringify(r) === JSON.stringify({ volume_id: vol, owners: 1 })));
    const upd = await as(user(ADMIN), () => db.query("update volumes set price = 120, release_date = null where id = $1 returning id", [vol]));
    assert.equal(upd.rows.length, 1);
    const del = await as(user(ADMIN), () => db.query("delete from volumes where id = $1 returning id", [vol]));
    assert.equal(del.rows.length, 1);
    assert.equal(await count("select 1 from owned_volumes where volume_id = $1", [vol]), 0);
  });

  test("เห็นคำขอทุกคน และเพิ่มสำนักพิมพ์ได้", async () => {
    assert.ok((await as(user(ADMIN), () => count("select 1 from submissions"))) > 1);
    await as(user(ADMIN), () => db.query("insert into publishers (name) values ('สำนักพิมพ์ใหม่')"));
  });

  test("ตั้ง AniList ของฉบับได้ ส่วนผู้ใช้ทั่วไปแก้ไม่ได้", async () => {
    const set = (who: Who, id: number | null) =>
      as(who, () => db.query("update thai_editions set anilist_id = $1 where id = 1 returning id", [id]));
    assert.equal((await set(user(USER), 999)).rows.length, 0);
    assert.equal((await set(user(ADMIN), 148082)).rows.length, 1);
    const r = await as(anon, () => db.query<{ anilist_id: number | null }>("select anilist_id from thai_editions where id = 1"));
    assert.deepEqual(r.rows, [{ anilist_id: 148082 }]);
    assert.equal((await set(user(ADMIN), null)).rows.length, 1);
  });

  test("ใส่วันประกาศของฉบับได้เฉพาะเมื่อมีลิงก์ประกาศ ส่วนผู้ใช้ทั่วไปแก้ไม่ได้", async () => {
    const set = (who: Who, date: string | null, url: string | null) =>
      as(who, () =>
        db.query("update thai_editions set announced_on = $1, announcement_url = $2 where id = 1 returning id", [date, url]),
      );
    assert.equal((await set(user(USER), "2026-11-01", "https://example.com/a")).rows.length, 0);
    // ต้องมีทั้งวันที่และลิงก์ (http/https) หรือว่างทั้งคู่
    await assert.rejects(set(user(ADMIN), "2026-11-01", null), /thai_editions_announcement_check/);
    await assert.rejects(set(user(ADMIN), null, "https://example.com/a"), /thai_editions_announcement_check/);
    await assert.rejects(set(user(ADMIN), "2026-11-01", "javascript:alert(1)"), /thai_editions_announcement_check/);
    assert.equal((await set(user(ADMIN), "2026-11-01", "https://example.com/a")).rows.length, 1);
    const r = await as(anon, () => db.query("select announced_on::text, announcement_url from thai_editions where id = 1"));
    assert.deepEqual(r.rows, [{ announced_on: "2026-11-01", announcement_url: "https://example.com/a" }]);
    assert.equal((await set(user(ADMIN), null, null)).rows.length, 1);
  });

  test("ลบฉบับที่เพิ่มซ้ำได้ ของที่ผูกกับฉบับหายตาม ส่วนผู้ใช้ทั่วไปลบไม่ได้", async () => {
    const e = (await db.query<{ id: number }>("insert into thai_editions (series_id, publisher_id, format) values (1, 1, 'ln') returning id")).rows[0].id;
    const v = (await db.query<{ id: number }>("insert into volumes (edition_id, number) values ($1, 1) returning id", [e])).rows[0].id;
    await db.query("insert into follows (user_id, edition_id) values ($1, $2)", [USER, e]);
    await db.query("insert into owned_volumes (user_id, volume_id) values ($1, $2)", [USER, v]);

    const del = (who: Who) => as(who, () => db.query("delete from thai_editions where id = $1 returning id", [e]));
    assert.equal((await del(user(USER))).rows.length, 0);
    assert.equal((await del(user(ADMIN))).rows.length, 1);
    assert.equal(await count("select 1 from volumes where edition_id = $1", [e]), 0);
    assert.equal(await count("select 1 from follows where edition_id = $1", [e]), 0);
    assert.equal(await count("select 1 from owned_volumes where volume_id = $1", [v]), 0);
    // ฉบับอื่นของเรื่องเดียวกันไม่โดนลบไปด้วย
    assert.equal(await count("select 1 from thai_editions where id = 1"), 1);
  });
});

describe("บัญชีและปฏิทิน", () => {
  test("ลิงก์ปฏิทินเห็นเฉพาะเรื่องที่เจ้าของ token ติดตาม", async () => {
    const token = (
      await as(user(USER), () => db.query<{ token: string }>(`insert into calendar_feeds (user_id) values ('${USER}') returning token`))
    ).rows[0].token;
    const r = await rpc(anon, "calendar_feed_editions", { feed_token: token });
    assert.equal(r.rows.length, 1);
    const wrong = await rpc(anon, "calendar_feed_editions", { feed_token: "00000000-0000-0000-0000-000000000000" });
    assert.equal(wrong.rows.length, 0);
  });

  test("ลบบัญชีตัวเองได้ และข้อมูลของบัญชีนั้นหายตามไป", async () => {
    await db.query(`insert into follows (user_id, edition_id) values ('${OTHER}', 1)`);
    await rpc(user(OTHER), "delete_my_account", {});
    assert.equal(await count("select 1 from auth.users where id = $1", [OTHER]), 0);
    assert.equal(await count("select 1 from follows where user_id = $1", [OTHER]), 0);
    assert.equal(await count("select 1 from auth.users where id = $1", [USER]), 1);
  });
});

describe("migrations", () => {
  test("ไฟล์ตั้งแต่ 0002 รันซ้ำบนฐานข้อมูลที่มีข้อมูลแล้วได้ โดยข้อมูลไม่หาย", async () => {
    const before = await count("select 1 from submissions");
    for (const file of migrationFiles().slice(1)) {
      await assert.doesNotReject(db.exec(readMigration(file)), file);
    }
    assert.equal(await count("select 1 from submissions"), before);
  });

  test("setup.sql (สำหรับฐานข้อมูลใหม่) รันผ่าน และได้โครงสร้างเดียวกับ migrations", async () => {
    const fresh = await emptySupabaseDb();
    await fresh.exec(readFileSync(new URL("../setup.sql", import.meta.url), "utf8"));
    assert.deepEqual(diffFingerprints(await fingerprint(await createLocalDb()), await fingerprint(fresh)), []);
    assert.ok(Number((await fresh.query<{ n: number }>("select count(*)::int as n from volumes")).rows[0].n) > 0);
  });

  test("ตรวจเจอฐานข้อมูลที่ฟังก์ชันไม่ตรงกับ repo และบอกไฟล์ที่ต้องรัน", async () => {
    const broken = await createLocalDb({
      patch: (file, sql) => (file.startsWith("0004") ? sql.replaceAll("trim(reject_submission.note)", "trim(note)") : sql),
    });
    const diff = diffFingerprints(await fingerprint(await createLocalDb()), await fingerprint(broken));
    assert.deepEqual(diff, [{ item: "function reject_submission(submission_id bigint, note text)", problem: "different" }]);
    assert.equal(migrationFor(diff[0].item), "0004_fix_review_functions.sql");
  });

  test("diffFingerprints แยกของที่ขาด ต่าง และเกิน", () => {
    const diff = diffFingerprints(
      [
        { item: "a", hash: "1" },
        { item: "b", hash: "2" },
      ],
      [
        { item: "b", hash: "x" },
        { item: "c", hash: "3" },
      ],
    );
    assert.deepEqual(diff, [
      { item: "a", problem: "missing" },
      { item: "b", problem: "different" },
      { item: "c", problem: "extra" },
    ]);
  });
});
