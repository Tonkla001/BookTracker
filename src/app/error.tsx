"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * หน้าเมื่อเกิดข้อผิดพลาดที่ไม่คาดคิด (แทนหน้า "This page couldn't load" ภาษาอังกฤษ)
 * แถบด้านบนยังอยู่ เพราะไฟล์นี้ครอบแค่เนื้อหาของหน้า ไม่ครอบ layout
 * รหัสอ้างอิง (digest) ใช้จับคู่กับ log ฝั่งเซิร์ฟเวอร์ใน Vercel ได้
 */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <h1 className="text-2xl font-bold">เกิดข้อผิดพลาด</h1>
      <p className="text-slate-400">หน้านี้โหลดไม่สำเร็จ อาจเป็นปัญหาชั่วคราว ลองใหม่อีกครั้ง ถ้ายังไม่ได้ ลองออกจากระบบแล้วเข้าใหม่</p>
      <div className="flex gap-2">
        <button type="button" onClick={() => retry()} className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-700">
          ลองใหม่
        </button>
        <Link href="/" className="rounded-lg border border-slate-700 px-5 py-2.5 hover:bg-slate-800">
          กลับหน้าแรก
        </Link>
      </div>
      {digest && <p className="text-xs text-slate-400">รหัสอ้างอิง: {digest}</p>}
    </div>
  );
}
