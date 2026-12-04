import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { GuestButton } from "@/components/GuestButton";
import { SearchBox } from "@/components/SearchBox";
import { CardGridSkeleton, Cover, EditionCard, FormatBadge } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getUpcomingVolumes, searchEditions, todayInBangkok } from "@/lib/data";
import { baht, thaiDate } from "@/lib/format";

export default function Home() {
  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col items-start gap-4 rounded-2xl bg-gradient-to-br from-blue-600 via-blue-800 to-blue-950 p-8 text-white">
        <h1 className="text-3xl font-bold sm:text-4xl">เล่มต่อไปออกเมื่อไร?</h1>
        <p className="max-w-xl text-blue-100">
          ติดตามมังงะและไลท์โนเวลฉบับแปลไทยในที่เดียว ดูวันวางขาย เช็กเล่มที่ยังขาด และรู้ว่าเรื่องไหนยังไม่มีข่าวเล่มต่อไป
        </p>
        <SearchBox />
        <Suspense>
          <GuestCta />
        </Suspense>
      </section>

      <section>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-xl font-bold">วางขายใน 60 วันนี้</h2>
          <Link href="/calendar" className="text-sm text-blue-400 hover:underline">
            ดูปฏิทิน →
          </Link>
        </div>
        <Suspense fallback={<div className="h-48 animate-pulse rounded-xl bg-slate-800" />}>
          <Upcoming />
        </Suspense>
      </section>

      <section>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-xl font-bold">ทุกเรื่อง</h2>
          <Link href="/search" className="text-sm text-blue-400 hover:underline">
            ดูทั้งหมด →
          </Link>
        </div>
        <Suspense fallback={<CardGridSkeleton />}>
          <AllEditions />
        </Suspense>
      </section>
    </div>
  );
}

/** คนที่ยังไม่ได้ล็อกอิน: ชวนลองใช้ชั้นหนังสือกับหน้าต้องซื้อด้วยบัญชีทดลอง */
async function GuestCta() {
  await connection();
  if (await getCurrentUser()) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-blue-100">
      <GuestButton className="rounded-lg bg-white px-4 py-2 font-semibold text-blue-900 hover:bg-blue-50" />
      <span>ดูชั้นหนังสือ เล่มที่ขาด และรายการต้องซื้อ ด้วยบัญชีทดลอง</span>
    </div>
  );
}

async function Upcoming() {
  await connection();
  const today = todayInBangkok();
  const volumes = await getUpcomingVolumes(today, 60);
  if (volumes.length === 0) return <p className="text-slate-400">ยังไม่มีเล่มที่ประกาศวันวางขาย</p>;

  return (
    <ul className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-900">
      {volumes.map((v) => (
        <li key={v.id}>
          <Link href={`/series/${v.series.slug}`} className="flex items-center gap-4 p-3 hover:bg-slate-800">
            <div className="w-24 shrink-0 text-center">
              <div className="text-lg font-bold text-blue-400">{thaiDate(v.release_date, false)}</div>
              {v.release_date === today && <div className="text-xs font-medium text-blue-400">วันนี้!</div>}
            </div>
            <Cover series={v.series} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">
                {v.series.title_th} <span className="text-slate-400">เล่ม {v.number}</span>
              </div>
              <div className="text-xs text-slate-400">{v.publisher.name}</div>
            </div>
            <FormatBadge format={v.format} />
            <div className="hidden w-20 text-right text-sm text-slate-400 sm:block">{baht(v.price)}</div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function AllEditions() {
  await connection();
  const today = todayInBangkok();
  const editions = await searchEditions();
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {editions.map((e) => (
        <EditionCard key={e.id} edition={e} today={today} />
      ))}
    </div>
  );
}
