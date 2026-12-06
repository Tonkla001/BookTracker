// บัญชีผู้ใช้: ลบบัญชี และลิงก์ปฏิทินส่วนตัว (ตาราง/ฟังก์ชันอยู่ใน supabase/migrations/0003_account.sql)

import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { DEMO_USER_COOKIE, type CurrentUser } from "./auth";
import { clearDemoLibrary } from "./library";
import { getServerSupabase, isDemoMode, supabaseKey, supabaseUrl } from "./supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** ยังไม่ได้รัน 0003_account.sql ในฐานข้อมูล (ไม่มีฟังก์ชันหรือตาราง) */
function missingSetup(error: { code?: string; message: string }) {
  return error.code === "PGRST202" || error.code === "PGRST205" || error.code === "42P01" || error.code === "42883";
}

export class AccountSetupError extends Error {}

/** ลบบัญชีพร้อมข้อมูลทั้งหมดของผู้ใช้คนนี้ แล้วออกจากระบบ กู้คืนไม่ได้ */
export async function deleteAccount(user: CurrentUser) {
  if (user.demo) {
    (await cookies()).delete(DEMO_USER_COOKIE);
    await clearDemoLibrary();
    return;
  }
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("delete_my_account");
  if (error) {
    if (missingSetup(error)) throw new AccountSetupError("ยังไม่ได้รัน supabase/migrations/0003_account.sql");
    throw error;
  }
  // บัญชีถูกลบแล้ว เซิร์ฟเวอร์อาจตอบว่าไม่รู้จัก token ไม่เป็นไร ขอแค่ลบ cookie ของ session ออก
  await supabase.auth.signOut().catch(() => {});
}

export type FeedState = { status: "demo" } | { status: "setup" } | { status: "none" } | { status: "ready"; token: string };

export async function getFeed(user: CurrentUser): Promise<FeedState> {
  if (user.demo) return { status: "demo" };
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.from("calendar_feeds").select("token").maybeSingle();
  if (error) {
    if (missingSetup(error)) return { status: "setup" };
    throw error;
  }
  return data ? { status: "ready", token: data.token } : { status: "none" };
}

/** สร้างลิงก์ใหม่ (ถ้ามีอยู่แล้ว ลิงก์เก่าจะใช้ไม่ได้ทันที) */
export async function rotateFeed(user: CurrentUser) {
  if (user.demo) return;
  const supabase = await getServerSupabase();
  const { error } = await supabase
    .from("calendar_feeds")
    .upsert({ user_id: user.id, token: crypto.randomUUID(), created_at: new Date().toISOString() });
  if (error) throw error;
}

export async function revokeFeed(user: CurrentUser) {
  if (user.demo) return;
  const supabase = await getServerSupabase();
  const { error } = await supabase.from("calendar_feeds").delete().eq("user_id", user.id);
  if (error) throw error;
}

/**
 * id ฉบับที่เจ้าของ token ติดตาม (null = token ไม่ถูกต้อง)
 * แอปปฏิทินไม่มี cookie จึงเรียกในฐานะ anon ผ่านฟังก์ชันที่คืนค่าได้แค่รายการนี้
 */
export async function feedEditionIds(token: string): Promise<number[] | null> {
  if (isDemoMode || !UUID.test(token)) return null;
  const supabase = createClient(supabaseUrl!, supabaseKey!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await supabase.rpc("calendar_feed_editions", { feed_token: token });
  if (error) {
    console.error("[feedEditionIds]", error.code, error.message);
    return null;
  }
  return (data as number[]).map(Number);
}
