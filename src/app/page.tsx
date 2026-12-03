import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SearchBox } from "@/components/SearchBox";
import { CardGridSkeleton, Cover, EditionCard, FormatBadge } from "@/components/ui";
import { getUpcomingVolumes, searchEditions, todayInBangkok } from "@/lib/data";
import { baht, thaiDate } from "@/lib/format";

export default function Home() {
  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col items-start gap-4 rounded-2xl bg-gradient-to-br from-rose-600 to-orange-500 p-8 text-white">
        <h1 className="text-3xl font-bold sm:text-4xl">เล่มต่อไปออกเมื่อไร?</h1>
        <p className="max-w-xl text-rose-50">
          ติดตามมังงะและไลท์โนเวลฉบับแปลไทยในที่เดียว ดูวันวางขาย เช็กเล่มที่ยังขาด และรู้ทันเรื่องที่โดนดอง
        </p>
        <SearchBox />
      </section>

      <section>
        <h2 className="mb-4 text-xl font-bold">วางขายใน 60 วันนี้</h2>
        <Suspense fallback={<div className="h-48 animate-pulse rounded-xl bg-zinc-200" />}>
          <Upcoming />
        </Suspense>
      </section>

      <section>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-xl font-bold">ทุกเรื่อง</h2>
          <Link href="/search" className="text-sm text-rose-600 hover:underline">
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

async function Upcoming() {
  await connection();
  const today = todayInBangkok();
  const volumes = await getUpcomingVolumes(today, 60);
  if (volumes.length === 0) return <p className="text-zinc-500">ยังไม่มีเล่มที่ประกาศวันวางขาย</p>;

  return (
    <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
      {volumes.map((v) => (
        <li key={v.id}>
          <Link href={`/series/${v.series.slug}`} className="flex items-center gap-4 p-3 hover:bg-zinc-50">
            <div className="w-24 shrink-0 text-center">
              <div className="text-lg font-bold text-rose-600">{thaiDate(v.release_date, false)}</div>
              {v.release_date === today && <div className="text-xs font-medium text-rose-600">วันนี้!</div>}
            </div>
            <Cover series={v.series} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">
                {v.series.title_th} <span className="text-zinc-500">เล่ม {v.number}</span>
              </div>
              <div className="text-xs text-zinc-500">{v.publisher.name}</div>
            </div>
            <FormatBadge format={v.format} />
            <div className="hidden w-20 text-right text-sm text-zinc-600 sm:block">{baht(v.price)}</div>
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
