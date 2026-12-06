// ข้อมูลที่ผู้ใช้ส่งเข้ามา และสิทธิ์แอดมิน
// ใช้ Supabase client ที่ผูกกับผู้ใช้ที่ล็อกอิน ทำให้ RLS ในฐานข้อมูลคุมสิทธิ์ให้อีกชั้น
// (ผู้ใช้ทั่วไปเห็นเฉพาะของตัวเอง แอดมินเห็นทั้งหมด)

import type { CurrentUser } from "./auth";
import { getServerSupabase, isDemoMode } from "./supabase";
import type { Format } from "./types";

export type SubmissionStatus = "pending" | "approved" | "rejected";

export interface Submission {
  id: number;
  edition_id: number;
  volume_number: number;
  release_date: string | null;
  price: number | null;
  source_url: string;
  note: string | null;
  status: SubmissionStatus;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  edition: { format: Format; series: { title_th: string; slug: string }; publisher: { name: string } };
  /** ข้อมูลเล่มนี้ที่มีอยู่ตอนนี้ (null = เล่มใหม่) ใช้เทียบในหน้าแอดมิน */
  current?: { release_date: string | null; price: number | null } | null;
}

const SELECT = "*, edition:thai_editions(format, series(title_th, slug), publisher:publishers(name))";

/** เป็นแอดมินไหม (ถ้ายังไม่ได้รัน 0002_admin.sql หรือเกิดข้อผิดพลาด ถือว่าไม่ใช่) */
export async function isAdmin(user: CurrentUser | null): Promise<boolean> {
  if (!user || user.demo || isDemoMode) return false;
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("is_admin");
  if (error) {
    console.error("[isAdmin]", error.message);
    return false;
  }
  return data === true;
}

/**
 * สำหรับแอดมิน: จำนวนผู้ใช้ที่ติ๊ก "มีแล้ว" แต่ละเล่มของฉบับไทยนี้ (volume id → จำนวน) ใช้เตือนก่อนลบเล่ม
 * ถ้ายังไม่ได้รัน 0006_volume_owner_counts.sql ได้ Map ว่าง ปุ่มลบยังใช้ได้ แค่ไม่มีตัวเลขเตือน
 */
export async function getVolumeOwnerCounts(editionId: number): Promise<Map<number, number>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("volume_owner_counts", { for_edition: editionId });
  if (error) {
    console.error("[getVolumeOwnerCounts]", error.message);
    return new Map();
  }
  return new Map((data as { volume_id: number; owners: number }[]).map((r) => [r.volume_id, r.owners]));
}

/** ข้อมูลที่ผู้ใช้คนนี้ส่ง ล่าสุดก่อน */
export async function getMySubmissions(user: CurrentUser): Promise<Submission[]> {
  if (user.demo) return [];
  const supabase = await getServerSupabase();
  const { data, error } = await supabase
    .from("submissions")
    .select(SELECT)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return data as Submission[];
}

/** สำหรับแอดมิน: คำขอที่รออนุมัติ (เก่าก่อน) พร้อมข้อมูลเล่มเดิมไว้เทียบ */
export async function getPendingSubmissions(): Promise<Submission[]> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase
    .from("submissions")
    .select(SELECT)
    .eq("status", "pending")
    .order("created_at")
    .limit(100);
  if (error) throw error;
  const list = data as Submission[];
  if (list.length === 0) return list;

  const { data: vols, error: e2 } = await supabase
    .from("volumes")
    .select("edition_id, number, release_date, price")
    .in("edition_id", [...new Set(list.map((s) => s.edition_id))]);
  if (e2) throw e2;
  const key = (e: number, n: number) => `${e}:${n}`;
  const current = new Map(vols.map((v) => [key(v.edition_id, v.number), v]));
  return list.map((s) => ({ ...s, current: current.get(key(s.edition_id, s.volume_number)) ?? null }));
}

/** สำหรับแอดมิน: คำขอที่ตัดสินไปแล้วล่าสุด */
export async function getRecentlyReviewed(limit = 10): Promise<Submission[]> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase
    .from("submissions")
    .select(SELECT)
    .neq("status", "pending")
    .order("reviewed_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data as Submission[];
}

/** สำหรับฟอร์มแอดมิน: รายชื่อเรื่องและสำนักพิมพ์ทั้งหมด */
export async function getCatalogOptions() {
  const supabase = await getServerSupabase();
  const [series, publishers] = await Promise.all([
    supabase.from("series").select("id, title_th").order("title_th"),
    supabase.from("publishers").select("id, name").order("name"),
  ]);
  if (series.error) throw series.error;
  if (publishers.error) throw publishers.error;
  return { series: series.data, publishers: publishers.data };
}
