"use client";

import { createBrowserClient } from "@supabase/ssr";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { takeNextPath } from "./LoginSync";

/**
 * ลิงก์ในอีเมลพามาที่ /auth/finish#access_token=...&refresh_token=...
 * ส่วนหลัง # ไม่ถูกส่งไปที่เซิร์ฟเวอร์ จึงต้องอ่านในเบราว์เซอร์
 * createBrowserClient เก็บ session ลง cookie ให้ฝั่งเซิร์ฟเวอร์อ่านได้ในคำขอถัดไป
 */
export function FinishLogin() {
  const [error, setError] = useState<string | null>(null);
  // React โหมด dev รัน effect สองครั้ง แต่ token อ่านได้ครั้งเดียว (รอบแรกลบออกจาก URL แล้ว)
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    // ลบ token ออกจากแถบที่อยู่ทันที ไม่ให้ค้างในประวัติเบราว์เซอร์
    window.history.replaceState(null, "", window.location.pathname);

    const fail = (message: string) => queueMicrotask(() => setError(message));
    const description = hash.get("error_description");
    if (description) return fail(description);

    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    if (!access_token || !refresh_token) return fail("ไม่พบข้อมูลเข้าสู่ระบบในลิงก์");

    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );
    supabase.auth.setSession({ access_token, refresh_token }).then(({ error }) => {
      if (error) return fail(error.message);
      // โหลดหน้าใหม่ทั้งหน้า ให้เซิร์ฟเวอร์อ่าน cookie ใหม่ และกลับไปหน้าที่ผู้ใช้จะไปก่อนถูกพามาล็อกอิน (ถ้ามี)
      window.location.replace(takeNextPath() ?? "/shelf");
    });
  }, []);

  if (error) {
    return (
      <div className="flex flex-col gap-3">
        <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-300">
          เข้าสู่ระบบไม่สำเร็จ: {error}
          <br />
          ลิงก์อาจหมดอายุหรือถูกใช้ไปแล้ว ลองขอลิงก์ใหม่อีกครั้ง
        </p>
        <Link href="/login" className="text-sm text-blue-400 hover:underline">
          ← กลับไปหน้าเข้าสู่ระบบ
        </Link>
      </div>
    );
  }
  return <p className="text-slate-400">กำลังเข้าสู่ระบบ...</p>;
}
