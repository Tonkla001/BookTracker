import { cookies } from "next/headers";
import { getServerSupabase, isDemoMode } from "./supabase";

export interface CurrentUser {
  id: string;
  email: string;
  demo: boolean;
}

export const DEMO_USER_COOKIE = "demo_user";

/** ผู้ใช้ที่ล็อกอินอยู่ หรือ null ถ้ายังไม่ได้ล็อกอิน */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  if (isDemoMode) {
    const name = (await cookies()).get(DEMO_USER_COOKIE)?.value;
    return name ? { id: "demo", email: name, demo: true } : null;
  }

  const supabase = await getServerSupabase();
  // getClaims ตรวจลายเซ็นของ token ด้วย จึงเชื่อถือได้ (ต่างจาก getSession ที่อ่าน cookie อย่างเดียว)
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) return null;
  return { id: claims.sub, email: String(claims.email ?? ""), demo: false };
}
