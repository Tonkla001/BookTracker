import type { Metadata } from "next";
import Link from "next/link";
import { SearchBox } from "@/components/SearchBox";

export const metadata: Metadata = {
  title: "ไม่พบหน้านี้ – NextVol",
};

// ใช้ทั้งตอนพิมพ์ลิงก์ผิด และตอนเปิดหน้าเรื่องที่ไม่มีในระบบ (notFound())
export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-6 py-12 text-center">
      <div className="flex items-end gap-2" aria-hidden>
        <div className="h-20 w-6 rounded bg-blue-900" />
        <div className="h-24 w-6 rounded bg-blue-700" />
        <div className="h-16 w-6 -rotate-12 rounded bg-slate-700 opacity-60" />
        <div className="h-24 w-6 rounded bg-blue-500" />
        <div className="h-20 w-6 rounded bg-blue-400" />
      </div>
      <div>
        <p className="text-sm font-semibold text-blue-400">404</p>
        <h1 className="mt-1 text-3xl font-bold">ไม่พบหน้านี้</h1>
        <p className="mt-2 text-slate-400">
          เล่มนี้อาจยังไม่ออก หรือลิงก์อาจพิมพ์ผิด ลองค้นหาชื่อเรื่องดูอีกครั้ง
        </p>
      </div>
      <SearchBox />
      <div className="flex gap-4 text-sm">
        <Link href="/" className="text-blue-400 hover:underline">
          ← กลับหน้าแรก
        </Link>
        <Link href="/calendar" className="text-blue-400 hover:underline">
          ดูปฏิทินวันวางขาย
        </Link>
      </div>
    </div>
  );
}
