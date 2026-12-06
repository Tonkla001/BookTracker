import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { AnnouncementList } from "@/components/announcements";
import { parsePublisherFilter, publishersWithCounts } from "@/lib/announcements";
import { getCurrentUser } from "@/lib/auth";
import { getAnnouncements, todayInBangkok } from "@/lib/data";
import { isAdmin } from "@/lib/submissions";
import { publisherLabel } from "@/lib/sample-data";

export const metadata: Metadata = {
  title: "ประกาศลิขสิทธิ์ใหม่ – NextVol",
  description: "สำนักพิมพ์ไทยไหนประกาศลิขสิทธิ์มังงะหรือไลท์โนเวลเรื่องใหม่อะไรบ้าง เรียงจากประกาศล่าสุด พร้อมลิงก์ประกาศทางการ",
};

export default function AnnouncementsPage(props: PageProps<"/announcements">) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">ประกาศลิขสิทธิ์ใหม่</h1>
        <p className="mt-1 text-sm text-slate-400">
          มังงะและไลท์โนเวลที่สำนักพิมพ์ไทยประกาศว่าได้ลิขสิทธิ์ เรียงจากประกาศล่าสุด กด &quot;ประกาศ ↗&quot; เพื่อเปิดประกาศทางการของสำนักพิมพ์
        </p>
      </div>
      <Suspense fallback={<div className="h-72 skeleton rounded-xl" />}>
        <Announcements searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Announcements({ searchParams }: { searchParams: PageProps<"/announcements">["searchParams"] }) {
  await connection();
  const { publisher } = await searchParams;
  const today = todayInBangkok();
  const [all, admin] = await Promise.all([getAnnouncements(), getCurrentUser().then(isAdmin)]);
  const publishers = publishersWithCounts(all);
  const selected = parsePublisherFilter(publisher);
  const active = publishers.some((p) => p.publisher.id === selected) ? selected : null;
  const shown = active ? all.filter((e) => e.publisher.id === active) : all;

  if (all.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
        ยังไม่มีประกาศลิขสิทธิ์ใหม่ ดู
        <Link href="/search" className="text-blue-400 underline-offset-2 hover:underline">
          ทุกเรื่อง
        </Link>
        ที่มีบนเว็บได้
      </p>
    );
  }

  const chip = (selectedChip: boolean) =>
    `whitespace-nowrap rounded-full border px-3 py-1 text-sm transition-colors ${
      selectedChip ? "border-blue-500 bg-blue-500/15 text-blue-200" : "border-slate-700 text-slate-400 hover:text-slate-100"
    }`;

  return (
    <>
      {publishers.length > 1 && (
        <nav aria-label="กรองตามสำนักพิมพ์" className="flex flex-wrap gap-2">
          <Link href="/announcements" aria-current={active === null ? "page" : undefined} className={chip(active === null)}>
            ทุกสำนักพิมพ์ ({all.length})
          </Link>
          {publishers.map(({ publisher: p, count }) => (
            <Link
              key={p.id}
              href={`/announcements?publisher=${p.id}`}
              aria-current={active === p.id ? "page" : undefined}
              className={chip(active === p.id)}
            >
              {publisherLabel(p)} ({count})
            </Link>
          ))}
        </nav>
      )}
      <AnnouncementList editions={shown} today={today} admin={admin} />
    </>
  );
}
