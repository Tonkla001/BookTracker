import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** true เมื่อยังไม่ได้ตั้งค่า Supabase: เว็บใช้ข้อมูลตัวอย่างและล็อกอินแบบทดลอง */
export const isDemoMode = !supabaseUrl || !supabaseKey;

/**
 * Supabase client ที่รู้ว่าผู้ใช้คนไหนล็อกอินอยู่ (อ่าน session จาก cookie)
 * ใช้ได้ใน Server Component, Server Action และ Route Handler
 */
export async function getServerSupabase() {
  if (isDemoMode) throw new Error("ยังไม่ได้ตั้งค่า Supabase");
  const cookieStore = await cookies();
  return createServerClient(supabaseUrl!, supabaseKey!, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) cookieStore.set(name, value, options);
        } catch {
          // Server Component เขียน cookie ไม่ได้ ไม่เป็นไร เพราะ proxy.ts ต่ออายุ session ให้แล้ว
        }
      },
    },
  });
}
