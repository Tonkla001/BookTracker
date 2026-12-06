"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { Icon, type IconName } from "./icons";

// แถบล่างของมือถือมีที่ 5 ช่อง: "ทุกเรื่อง" ไม่อยู่ในแถบล่าง (ค้นหาได้จากกล่องค้นหาในหน้าแรก)
const LINKS: { href: string; label: string; icon: IconName; mobileOnly?: boolean; desktopOnly?: boolean }[] = [
  { href: "/", label: "หน้าแรก", icon: "home", mobileOnly: true },
  { href: "/announcements", label: "ลิขสิทธิ์ใหม่", icon: "megaphone" },
  { href: "/search", label: "ทุกเรื่อง", icon: "search", desktopOnly: true },
  { href: "/calendar", label: "ปฏิทิน", icon: "calendar" },
  { href: "/shelf", label: "ชั้นหนังสือ", icon: "shelf" },
  { href: "/buylist", label: "ต้องซื้อ", icon: "cart" },
];

function isActive(pathname: string | null, href: string) {
  if (pathname === null) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * usePathname ในหน้าที่มีพารามิเตอร์ (เช่น /series/[slug]) ต้องอยู่ใน Suspense
 * ระหว่างรอจึงแสดงเมนูแบบไม่ไฮไลต์ไปก่อน แล้วค่อยไฮไลต์เมื่อรู้ path
 */
function withPathname(View: (props: { pathname: string | null }) => React.ReactNode) {
  function Current() {
    return <View pathname={usePathname()} />;
  }
  return function WithPathname() {
    return (
      <Suspense fallback={<View pathname={null} />}>
        <Current />
      </Suspense>
    );
  };
}

/** เมนูบนแถบด้านบน (จอใหญ่) ไฮไลต์หน้าที่เปิดอยู่ */
export const TopNavLinks = withPathname(function TopNavLinks({ pathname }) {
  return (
    <div className="hidden items-center gap-5 md:flex">
      {LINKS.filter((l) => !l.mobileOnly).map((l) => {
        const active = isActive(pathname, l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`relative py-1 text-sm transition-colors ${active ? "font-medium text-slate-100" : "text-slate-400 hover:text-slate-100"}`}
          >
            {l.label}
            {active && <span className="absolute inset-x-0 -bottom-[13px] h-0.5 rounded-full bg-blue-500" />}
          </Link>
        );
      })}
    </div>
  );
});

/** แถบเมนูล่างจอแบบแอป สำหรับมือถือ */
export const BottomNav = withPathname(function BottomNav({ pathname }) {
  return (
    <nav
      aria-label="เมนูหลัก"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-black/90 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-5">
        {LINKS.filter((l) => !l.desktopOnly).map((l) => {
          const active = isActive(pathname, l.href);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] transition-colors ${active ? "text-blue-400" : "text-slate-400"}`}
              >
                <Icon name={l.icon} className={`h-6 w-6 transition-transform ${active ? "scale-110" : ""}`} />
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
});
