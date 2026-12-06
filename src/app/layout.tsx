import type { Metadata } from "next";
import Link from "next/link";
import { Noto_Sans_Thai } from "next/font/google";
import { Suspense } from "react";
import { BottomNav, TopNavLinks } from "@/components/nav";
import { Toaster } from "@/components/toast";
import { UserMenu } from "@/components/UserMenu";
import { usingSampleData } from "@/lib/data";
import "./globals.css";

const notoThai = Noto_Sans_Thai({
  variable: "--font-noto-thai",
  subsets: ["thai", "latin"],
});

// บน Vercel ใช้โดเมนจริงของโปรเจกต์ (เปลี่ยนตามเองถ้าเปลี่ยนโดเมน) ตอนรันในเครื่องใช้ localhost
const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";

const description = "รวมประกาศมังงะและไลท์โนเวลฉบับแปลไทยเรื่องใหม่ของแต่ละสำนักพิมพ์ พร้อมลิงก์ประกาศทางการ";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "NextVol – รวมประกาศมังงะและไลท์โนเวลฉบับแปลไทย",
  description,
  openGraph: {
    siteName: "NextVol",
    title: "NextVol – รวมประกาศมังงะและไลท์โนเวลฉบับแปลไทย",
    description,
    locale: "th_TH",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${notoThai.variable} h-full antialiased`} style={{ colorScheme: "dark" }}>
      <body className="flex min-h-full flex-col overflow-x-clip bg-black text-slate-100">
        {usingSampleData && (
          <div className="bg-amber-500/15 px-4 py-1.5 text-center text-xs text-amber-300">
            กำลังใช้ข้อมูลตัวอย่าง (เรื่องและวันที่ทั้งหมดเป็นข้อมูลสมมติ) ตั้งค่า Supabase ใน .env.local เพื่อใช้ข้อมูลจริง
          </div>
        )}
        <header className="sticky top-0 z-10 border-b border-slate-800 bg-black/80 backdrop-blur">
          <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 whitespace-nowrap px-4 py-3">
            <Link href="/" className="text-xl font-bold tracking-tight" aria-label="NextVol หน้าแรก">
              Next<span className="text-blue-500">Vol</span>
            </Link>
            <TopNavLinks />
            <div className="ml-auto">
              <Suspense fallback={<div className="h-8 w-24" />}>
                <UserMenu />
              </Suspense>
            </div>
          </nav>
        </header>
        {/* สูงอย่างน้อยเต็มจอ ให้ footer อยู่ใต้ขอบจอตอนโครงโหลดยังสั้น ไม่กระโดดเมื่อเนื้อหาโหลดเสร็จ (CLS) */}
        <main className="mx-auto min-h-svh w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <footer className="flex flex-col gap-2 border-t border-slate-800 px-4 py-6 text-center text-xs text-slate-400">
          <p>
            ข้อมูลต้นฉบับจาก AniList · ข้อมูลฉบับไทยจากประกาศของสำนักพิมพ์ ผู้ใช้ช่วยกันแจ้ง และแอดมินตรวจก่อนขึ้นเว็บ ·{" "}
            <Link href="/submit" className="text-blue-400 hover:underline">
              แจ้งข้อมูลเล่ม
            </Link>
          </p>
          <p className="text-slate-400">
            NextVol ไม่ใช่เว็บไซต์ทางการของสำนักพิมพ์ใด ๆ วันวางขายและราคาอาจเปลี่ยนแปลงได้ โปรดตรวจสอบกับประกาศต้นทาง ·{" "}
            <Link href="/about" className="hover:text-slate-300 hover:underline">
              เกี่ยวกับและติดต่อ
            </Link>{" "}
            ·{" "}
            <Link href="/privacy" className="hover:text-slate-300 hover:underline">
              นโยบายความเป็นส่วนตัว
            </Link>
          </p>
        </footer>
        {/* เว้นที่ให้แถบเมนูล่างบนมือถือ */}
        <div className="h-16 md:hidden" />
        <BottomNav />
        <Toaster />
      </body>
    </html>
  );
}
