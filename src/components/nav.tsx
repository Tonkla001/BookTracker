"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

const ICONS: Record<string, React.ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  shelf: <path d="M4 4h3v16H4zM9 4h3v16H9zM14.5 4.5l2.9-.8 3.6 15.6-2.9.7zM2 21h20" />,
  cart: (
    <>
      <path d="M3 4h2l2.4 11h10.2L20 8H6.2" />
      <circle cx="9" cy="19.5" r="1.5" />
      <circle cx="17" cy="19.5" r="1.5" />
    </>
  ),
};

const LINKS = [
  { href: "/", label: "หน้าแรก", icon: "home", mobileOnly: true },
  { href: "/search", label: "ทุกเรื่อง", icon: "search" },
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
        {LINKS.map((l) => {
          const active = isActive(pathname, l.href);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] transition-colors ${active ? "text-blue-400" : "text-slate-400"}`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className={`h-6 w-6 transition-transform ${active ? "scale-110" : ""}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {ICONS[l.icon]}
                </svg>
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
});
