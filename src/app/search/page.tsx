import { Suspense } from "react";
import { connection } from "next/server";
import { SearchBox } from "@/components/SearchBox";
import { CardGridSkeleton, EditionCard } from "@/components/ui";
import { searchEditions, todayInBangkok } from "@/lib/data";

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
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const today = todayInBangkok();
  const editions = await searchEditions(query);

  return (
    <>
      <SearchBox defaultValue={query} />
      <p className="text-sm text-slate-400">
        {query ? `พบ ${editions.length} รายการสำหรับ "${query}"` : `ทั้งหมด ${editions.length} รายการ`}
      </p>
      {editions.length > 0 ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {editions.map((e) => (
            <EditionCard key={e.id} edition={e} today={today} />
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
          ไม่พบเรื่องนี้ ถ้ารู้ว่ามีฉบับแปลไทย ช่วยเพิ่มข้อมูลได้ (เร็ว ๆ นี้)
        </p>
      )}
    </>
  );
}
