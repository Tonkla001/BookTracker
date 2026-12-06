import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SearchBox } from "@/components/SearchBox";
import { CardGridSkeleton, EditionCard } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { searchEditions, todayInBangkok } from "@/lib/data";
import { getFollowedForCards } from "@/lib/library";
import { isSamplePublisher, realFirst } from "@/lib/sample-data";

export default function SearchPage(props: PageProps<"/search">) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">ค้นหาเรื่อง</h1>
      <Suspense fallback={<CardGridSkeleton />}>
        <Results searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  await connection();
  const { q, real } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const hideSample = real === "1";
  const today = todayInBangkok();
  const [found, followed] = await Promise.all([searchEditions(query), getCurrentUser().then(getFollowedForCards)]);
  const all = realFirst(found);
  const sampleCount = all.filter((e) => isSamplePublisher(e.publisher)).length;
  const editions = hideSample ? all.filter((e) => !isSamplePublisher(e.publisher)) : all;
  const toggleHref = `/search?${new URLSearchParams({ ...(query ? { q: query } : {}), ...(hideSample ? {} : { real: "1" }) })}`;

  return (
    <>
      <SearchBox defaultValue={query} hideSample={hideSample} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-400">
        <p>{query ? `พบ ${editions.length} รายการสำหรับ "${query}"` : `ทั้งหมด ${editions.length} รายการ`}</p>
        {(sampleCount > 0 || hideSample) && (
          <Link
            href={toggleHref}
            className="rounded-full border border-slate-700 px-3 py-1 hover:border-amber-400/50 hover:text-slate-100"
          >
            {hideSample ? "✓ ซ่อนข้อมูลตัวอย่างอยู่ (แสดงทั้งหมด)" : `ซ่อนข้อมูลตัวอย่าง (${sampleCount})`}
          </Link>
        )}
      </div>
      {editions.length > 0 ? (
        <section aria-labelledby="results-heading">
          <h2 id="results-heading" className="sr-only">ผลการค้นหา</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {editions.map((e) => (
              <EditionCard key={e.id} edition={e} today={today} followed={followed} />
            ))}
          </div>
        </section>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
          {hideSample && sampleCount > 0
            ? `มีแต่ข้อมูลตัวอย่าง ${sampleCount} รายการที่ถูกซ่อนไว้ ถ้ารู้ข้อมูลฉบับแปลไทยจริง`
            : "ไม่พบเรื่องนี้ ถ้ารู้ว่ามีฉบับแปลไทย"}{" "}
          <Link href="/submit" className="text-blue-400 underline-offset-2 hover:underline">
            ช่วยแจ้งข้อมูลเข้ามาได้
          </Link>
        </p>
      )}
    </>
  );
}
