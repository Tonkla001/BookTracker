import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "ลบบัญชีแล้ว – NextVol", robots: { index: false } };

export default function AccountDeletedPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
      <h1 className="text-2xl font-bold">ลบบัญชีเรียบร้อยแล้ว</h1>
      <p className="text-slate-400">ข้อมูลทั้งหมดของบัญชีนี้ถูกลบออกจากระบบแล้ว ขอบคุณที่ลองใช้ NextVol</p>
      <Link href="/" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
        กลับหน้าแรก
      </Link>
    </div>
  );
}
