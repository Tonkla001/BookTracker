import { NextResponse, type NextRequest } from "next/server";
import { getServerSupabase } from "@/lib/supabase";

// ปลายทางของลิงก์ในอีเมล (ต้องอยู่ใน Redirect URLs ของ Supabase) รองรับ 2 แบบ
// 1. PKCE: ?code=...  แลกเป็น session ที่นี่ (ใช้ได้เฉพาะเบราว์เซอร์เดียวกับที่กดขอลิงก์)
// 2. Implicit (ที่เว็บนี้ใช้): token อยู่หลัง #... ซึ่งเซิร์ฟเวอร์มองไม่เห็น
//    จึงส่งต่อไป /auth/finish และเบราว์เซอร์จะติดส่วน #... ไปด้วยเองตามมาตรฐาน HTTP
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");

  if (code) {
    const supabase = await getServerSupabase();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/shelf", request.url));
    console.error("[auth/callback] exchangeCodeForSession ไม่สำเร็จ:", error.message);
    return NextResponse.redirect(new URL("/login?error=1", request.url));
  }
  if (params.get("error")) {
    console.error("[auth/callback] Supabase ส่ง error มา:", params.get("error_code"), params.get("error_description"));
    return NextResponse.redirect(new URL("/login?error=1", request.url));
  }
  return NextResponse.redirect(new URL("/auth/finish", request.url));
}
