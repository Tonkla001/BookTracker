import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { getServerSupabase } from "@/lib/supabase";

// ลิงก์ในอีเมลพามาที่นี่พร้อม ?token_hash=...&type=email
// ฝั่งเซิร์ฟเวอร์ตรวจ token กับ Supabase โดยตรง จึงเปิดลิงก์จากเบราว์เซอร์ไหนก็ได้ในเครื่องนี้
// (ต่างจาก /auth/callback แบบ PKCE ที่ต้องเปิดในเบราว์เซอร์เดียวกับที่กดขอลิงก์)
// ต้องแก้เทมเพลตอีเมลใน Supabase ให้ชี้มาที่นี่ ดูวิธีใน README
const ALLOWED_TYPES: EmailOtpType[] = ["email", "magiclink", "signup"];

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;

  if (tokenHash && type && ALLOWED_TYPES.includes(type)) {
    const supabase = await getServerSupabase();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(new URL("/shelf", request.url));
    console.error("[auth/confirm] verifyOtp ไม่สำเร็จ:", error.message);
  }
  return NextResponse.redirect(new URL("/login?error=1", request.url));
}
