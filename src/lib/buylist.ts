// รายการต้องซื้อ: คำนวณจากเรื่องที่ติดตามและเล่มที่มีแล้ว ไม่ต้องเก็บข้อมูลเพิ่มในฐานข้อมูล
// ฟังก์ชันล้วน ไม่แตะ Next.js หรือ Supabase เพื่อให้เขียนเทสต์ได้ง่าย

import type { EditionDetail, Volume } from "./types";

export interface BuyGroup {
  edition: Omit<EditionDetail, "volumes">;
  volumes: Volume[];
  /** ราคารวมของกลุ่มนี้ (เฉพาะเล่มที่รู้ราคา) */
  subtotal: number;
}

export interface Buylist {
  /** เล่มที่วางขายแล้วแต่ยังไม่มี จัดกลุ่มตามเรื่อง เรียงตามชื่อ */
  missing: BuyGroup[];
  /** เล่มที่จะวางขายภายใน horizonDays วัน ที่ยังไม่มี เรียงตามวันวางขายของเล่มแรก */
  upcoming: BuyGroup[];
  totals: {
    missingCount: number;
    missingPrice: number;
    upcomingCount: number;
    upcomingPrice: number;
    /** จำนวนเล่มที่ยังไม่รู้ราคา (ยอดรวมจึงอาจต่ำกว่าจริง) */
    unknownPrice: number;
  };
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function group(edition: EditionDetail, volumes: Volume[]): BuyGroup {
  const { volumes: _all, ...rest } = edition;
  void _all;
  return { edition: rest, volumes, subtotal: volumes.reduce((s, v) => s + (v.price ?? 0), 0) };
}

/**
 * สร้างรายการต้องซื้อ
 * - นับเฉพาะเรื่องที่ติดตาม (ถ้าเลิกติดตาม แปลว่าไม่อยากซื้อต่อแล้ว)
 * - เล่มที่ยังไม่ประกาศวันวางขาย ไม่นับ เพราะยังซื้อไม่ได้
 */
export function buildBuylist(
  editions: EditionDetail[],
  followed: Set<number>,
  owned: Set<number>,
  today: string,
  horizonDays = 30,
): Buylist {
  const until = addDays(today, horizonDays);
  const missing: BuyGroup[] = [];
  const upcoming: BuyGroup[] = [];

  for (const e of editions) {
    if (!followed.has(e.id)) continue;
    const notOwned = [...e.volumes].sort((a, b) => a.number - b.number).filter((v) => !owned.has(v.id) && v.release_date);
    const released = notOwned.filter((v) => v.release_date! <= today);
    const soon = notOwned.filter((v) => v.release_date! > today && v.release_date! <= until);
    if (released.length) missing.push(group(e, released));
    if (soon.length) upcoming.push(group(e, soon));
  }

  missing.sort((a, b) => a.edition.series.title_th.localeCompare(b.edition.series.title_th, "th"));
  upcoming.sort((a, b) => a.volumes[0].release_date!.localeCompare(b.volumes[0].release_date!));

  const count = (gs: BuyGroup[]) => gs.reduce((n, g) => n + g.volumes.length, 0);
  const price = (gs: BuyGroup[]) => gs.reduce((n, g) => n + g.subtotal, 0);
  const unknownPrice = [...missing, ...upcoming].reduce((n, g) => n + g.volumes.filter((v) => v.price == null).length, 0);

  return {
    missing,
    upcoming,
    totals: {
      missingCount: count(missing),
      missingPrice: price(missing),
      upcomingCount: count(upcoming),
      upcomingPrice: price(upcoming),
      unknownPrice,
    },
  };
}

export type VolumeState = "owned" | "missing" | "upcoming" | "unannounced";

/** สถานะของแต่ละเล่ม ใช้ในช่อง "มีเล่มนี้หรือยัง?" */
export function volumeState(v: Volume, owned: Set<number>, today: string): VolumeState {
  if (owned.has(v.id)) return "owned";
  if (!v.release_date) return "unannounced";
  return v.release_date <= today ? "missing" : "upcoming";
}

export interface MonthBudget {
  /** YYYY-MM */
  month: string;
  /** ราคารวมของเล่มที่รู้ราคา */
  total: number;
  count: number;
  /** จำนวนเล่มที่ยังไม่รู้ราคา */
  unknownPrice: number;
  /** "ชื่อเรื่อง #เล่ม" ของเล่มในเดือนนั้น เรียงตามวันวางขาย */
  items: string[];
}

/**
 * งบที่ต้องเตรียมแต่ละเดือน จากเล่มที่ประกาศวันวางขายแล้วแต่ยังไม่ออก ของเรื่องที่ติดตาม (ไม่นับเล่มที่สั่งจองไว้แล้ว)
 * คืนครบทุกเดือนตั้งแต่เดือนนี้ไป months เดือน แม้เดือนนั้นไม่มีเล่มออก
 */
export function monthlyBudget(
  editions: EditionDetail[],
  followed: Set<number>,
  owned: Set<number>,
  today: string,
  months = 6,
): MonthBudget[] {
  const [y, m] = today.split("-").map(Number);
  const result: MonthBudget[] = Array.from({ length: months }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 + i, 1));
    return { month: d.toISOString().slice(0, 7), total: 0, count: 0, unknownPrice: 0, items: [] };
  });
  const byMonth = new Map(result.map((r) => [r.month, r]));

  const upcoming = editions
    .filter((e) => followed.has(e.id))
    .flatMap((e) => e.volumes.filter((v) => volumeState(v, owned, today) === "upcoming").map((v) => ({ e, v })))
    .sort((a, b) => a.v.release_date!.localeCompare(b.v.release_date!));

  for (const { e, v } of upcoming) {
    const bucket = byMonth.get(v.release_date!.slice(0, 7));
    if (!bucket) continue;
    bucket.count++;
    if (v.price == null) bucket.unknownPrice++;
    else bucket.total += v.price;
    bucket.items.push(`${e.series.title_th} #${v.number}`);
  }
  return result;
}
