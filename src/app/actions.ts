"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { refresh, revalidatePath } from "next/cache";
import { DEMO_USER_COOKIE, getCurrentUser } from "@/lib/auth";
import { getEditionsByIds, searchEditions, todayInBangkok } from "@/lib/data";
import { pickGuestSample } from "@/lib/guest";
import { AccountSetupError, deleteAccount, revokeFeed, rotateFeed } from "@/lib/account";
import { DELETE_CONFIRM_TEXT } from "@/lib/validate";
import { clearDemoLibrary, setFollow, setOwned } from "@/lib/library";
import { createClient } from "@supabase/supabase-js";
import { getServerSupabase, isDemoMode, supabaseKey, supabaseUrl } from "@/lib/supabase";

// ---------- ล็อกอิน / ออกจากระบบ ----------

export type LoginState = { ok: boolean; message: string } | null;

/** ส่งลิงก์เข้าสู่ระบบไปที่อีเมล (ไม่ต้องตั้งรหัสผ่าน) */
export async function sendMagicLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "รูปแบบอีเมลไม่ถูกต้อง" };
  }
  const h = await headers();
  const origin = h.get("origin") ?? `http://${h.get("host")}`;
  // ใช้ implicit flow: ลิงก์ในอีเมลจะพา token มาหลังเครื่องหมาย # แล้วหน้า /auth/finish อ่านในเบราว์เซอร์
  // ข้อดีคือเปิดลิงก์จากเบราว์เซอร์ไหนก็ได้ ต่างจาก PKCE (ค่าเริ่มต้น) ที่ต้องเป็นเบราว์เซอร์เดียวกับที่กดขอลิงก์
  // ถ้าตั้ง custom SMTP แล้วแก้เทมเพลตอีเมลได้ ให้เปลี่ยนไปใช้ /auth/confirm (token_hash) ซึ่งตรวจฝั่งเซิร์ฟเวอร์แทน
  const supabase = createClient(supabaseUrl!, supabaseKey!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) {
    // อีเมลของ Supabase แบบฟรีส่งได้ไม่กี่ฉบับต่อชั่วโมง (ทั้งโปรเจกต์) และขอซ้ำถี่ ๆ ด้วยอีเมลเดิมไม่ได้
    if (error.code === "over_email_send_rate_limit" || /rate limit/i.test(error.message)) {
      return { ok: false, message: "ตอนนี้มีการขอลิงก์บ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่ (ลิงก์ที่ส่งไปก่อนหน้ายังใช้ได้ภายใน 1 ชั่วโมง)" };
    }
    console.error("[sendMagicLink]", error.code, error.message);
    return { ok: false, message: "ส่งลิงก์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" };
  }
  return { ok: true, message: `ส่งลิงก์เข้าสู่ระบบไปที่ ${email} แล้ว กรุณาเช็กอีเมล` };
}

/** โหมดทดลอง: ล็อกอินได้ทันทีโดยไม่ต้องมีอีเมล */
export async function demoLogin() {
  if (!isDemoMode) throw new Error("ใช้ได้เฉพาะโหมดทดลอง");
  (await cookies()).set(DEMO_USER_COOKIE, "ผู้ใช้ทดลอง", { httpOnly: true, sameSite: "lax", path: "/" });
  redirect("/shelf");
}

/**
 * ปุ่ม "ลองใช้เลย": สร้างบัญชีทดลองที่ไม่ต้องมีอีเมล (Supabase anonymous sign-in)
 * แล้วใส่เรื่องที่ติดตามกับเล่มที่มีแล้วให้ 3 เรื่อง เพื่อให้เห็นชั้นหนังสือและหน้าต้องซื้อทันที
 */
export async function startGuest() {
  const sample = pickGuestSample(await searchEditions(), todayInBangkok());

  if (isDemoMode) {
    (await cookies()).set(DEMO_USER_COOKIE, "ผู้ใช้ทดลอง", { httpOnly: true, sameSite: "lax", path: "/" });
    const user = { id: "demo", email: "ผู้ใช้ทดลอง", demo: true, guest: false };
    for (const id of sample.follow) await setFollow(user, id, true);
    await setOwned(user, sample.owned, true);
    redirect("/shelf");
  }

  // ใช้ client ตัวเดียวกับที่เพิ่งล็อกอินบันทึกข้อมูลตั้งต้น เพราะ session ใหม่อยู่ใน client ตัวนี้แล้ว
  // (cookie ที่เพิ่งตั้งจะถูกส่งกลับไปที่เบราว์เซอร์ตอนจบคำขอนี้)
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.user) {
    // ยังไม่ได้เปิด Anonymous sign-ins ใน Supabase หรือขอถี่เกินไป
    console.error("[startGuest]", error?.code, error?.message);
    redirect("/login?guest=failed");
  }
  const user_id = data.user.id;
  const [follows, owned] = await Promise.all([
    supabase.from("follows").insert(sample.follow.map((edition_id) => ({ user_id, edition_id }))),
    supabase.from("owned_volumes").insert(sample.owned.map((volume_id) => ({ user_id, volume_id }))),
  ]);
  // ใส่ข้อมูลตั้งต้นไม่สำเร็จก็ยังใช้งานต่อได้ แค่ชั้นหนังสือจะว่าง
  if (follows.error || owned.error) console.error("[startGuest] seed", follows.error?.message, owned.error?.message);
  redirect("/shelf");
}

export async function logout() {
  if (isDemoMode) {
    (await cookies()).delete(DEMO_USER_COOKIE);
    await clearDemoLibrary();
  } else {
    await (await getServerSupabase()).auth.signOut();
  }
  redirect("/");
}

// ---------- ติดตาม / เล่มที่มีแล้ว ----------

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

function toId(value: FormDataEntryValue | null): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new Error("id ไม่ถูกต้อง");
  return n;
}

function done() {
  revalidatePath("/shelf");
  refresh();
}

export async function toggleFollow(formData: FormData) {
  const user = await requireUser();
  await setFollow(user, toId(formData.get("editionId")), formData.get("on") === "1");
  done();
}

export async function toggleOwned(formData: FormData) {
  const user = await requireUser();
  await setOwned(user, [toId(formData.get("volumeId"))], formData.get("on") === "1");
  done();
}

/** ติ๊ก/เอาออกหลายเล่มพร้อมกัน (volumeIds คั่นด้วยจุลภาค) ใช้กับปุ่ม "ซื้อครบทุกเล่ม" ในหน้าต้องซื้อ */
export async function toggleOwnedMany(formData: FormData) {
  const user = await requireUser();
  const ids = String(formData.get("volumeIds") ?? "")
    .split(",")
    .map((s) => toId(s));
  if (ids.length > 200) throw new Error("เลือกได้ครั้งละไม่เกิน 200 เล่ม");
  await setOwned(user, ids, formData.get("on") === "1");
  done();
}

/** ติ๊กทุกเล่มที่วางขายแล้วของฉบับนี้ว่า "มีแล้ว" และติดตามเรื่องนี้ไปด้วย */
export async function markAllReleasedOwned(formData: FormData) {
  const user = await requireUser();
  const editionId = toId(formData.get("editionId"));
  const [edition] = await getEditionsByIds([editionId]);
  if (!edition) throw new Error("ไม่พบฉบับนี้");
  const today = todayInBangkok();
  const released = edition.volumes.filter((v) => v.release_date && v.release_date <= today).map((v) => v.id);
  await setOwned(user, released, true);
  await setFollow(user, editionId, true);
  done();
}

// ---------- บัญชี ----------

export type DeleteState = { message: string } | null;

/** ลบบัญชีและข้อมูลทั้งหมดของผู้ใช้ (เรื่องที่ติดตาม เล่มที่มี ข้อมูลที่เคยแจ้ง ลิงก์ปฏิทิน) กู้คืนไม่ได้ */
export async function deleteMyAccount(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  const user = await requireUser();
  if (String(formData.get("confirm") ?? "").trim() !== DELETE_CONFIRM_TEXT) {
    return { message: `พิมพ์คำว่า "${DELETE_CONFIRM_TEXT}" เพื่อยืนยัน` };
  }
  try {
    await deleteAccount(user);
  } catch (e) {
    console.error("[deleteMyAccount]", e instanceof Error ? e.message : e);
    return {
      message:
        e instanceof AccountSetupError
          ? "ระบบลบบัญชียังไม่พร้อม (ผู้ดูแลยังไม่ได้ตั้งค่าฐานข้อมูล) กรุณาติดต่อผู้ดูแลเว็บ"
          : "ลบบัญชีไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
    };
  }
  redirect("/account/deleted");
}

/** สร้างลิงก์ปฏิทินส่วนตัวใหม่ (ลิงก์เก่าใช้ไม่ได้อีก) */
export async function createCalendarFeed() {
  const user = await requireUser();
  await rotateFeed(user);
  refresh();
}

export async function revokeCalendarFeed() {
  const user = await requireUser();
  await revokeFeed(user);
  refresh();
}
