import type { Metadata } from "next";
import Link from "next/link";
import { Noto_Sans_Thai } from "next/font/google";
import { Suspense } from "react";
import { UserMenu } from "@/components/UserMenu";
import { usingSampleData } from "@/lib/data";
import "./globals.css";

const notoThai = Noto_Sans_Thai({
  variable: "--font-noto-thai",
  subsets: ["thai", "latin"],
});

export const metadata: Metadata = {
  title: "ตามเล่ม – ติดตามมังงะและไลท์โนเวลฉบับแปลไทย",
  description: "เช็กวันวางขายเล่มใหม่ เล่มไหนมีแล้ว เล่มไหนขาด และเรื่องไหนโดนดอง",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${notoThai.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-zinc-50 text-zinc-900">
        {usingSampleData && (
          <div className="bg-amber-100 px-4 py-1.5 text-center text-xs text-amber-900">
            กำลังใช้ข้อมูลตัวอย่าง (เรื่องและวันที่ทั้งหมดเป็นข้อมูลสมมติ) ตั้งค่า Supabase ใน .env.local เพื่อใช้ข้อมูลจริง
          </div>
        )}
        <header className="border-b border-zinc-200 bg-white">
          <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
            <Link href="/" className="text-xl font-bold text-rose-600">
              📚 ตามเล่ม
            </Link>
            <Link href="/search" className="text-sm text-zinc-600 hover:text-zinc-900">
              ทุกเรื่อง
            </Link>
            <Link href="/shelf" className="text-sm text-zinc-600 hover:text-zinc-900">
              ชั้นหนังสือของฉัน
            </Link>
            <div className="ml-auto">
              <Suspense fallback={<div className="h-8 w-24" />}>
                <UserMenu />
              </Suspense>
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <footer className="border-t border-zinc-200 py-6 text-center text-xs text-zinc-500">
          ข้อมูลต้นฉบับจาก AniList · ข้อมูลฉบับไทยมาจากผู้ใช้ช่วยกันเพิ่ม
        </footer>
      </body>
    </html>
  );
}
