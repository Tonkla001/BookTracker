import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { BudgetChart } from "@/components/budget-chart";
import { BuyAllButton, BuyButton, BuylistProvider, OwnedLookup, type LookupSeries } from "@/components/buylist";
import { Cover, FormatBadge, PublisherName } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { buildBuylist, monthlyBudget, volumeState, type BuyGroup } from "@/lib/buylist";
import { getShelfEditions, todayInBangkok } from "@/lib/data";
import { baht, formatLabel, thaiDate } from "@/lib/format";
import { getLibrary } from "@/lib/library";

export const metadata: Metadata = { title: "ต้องซื้อ – NextVol" };

const HORIZONS = [30, 60, 90];

export default function BuylistPage(props: PageProps<"/buylist">) {
  return (
    <div className="flex flex-col gap-8 pb-20">
      <div>
        <h1 className="text-2xl font-bold">ต้องซื้อ</h1>
        <p className="mt-1 text-sm text-slate-400">
          รายการจากเรื่องที่ติดตาม เปิดหน้านี้ตอนอยู่ในร้าน ซื้อเล่มไหนแล้วกด &quot;ซื้อแล้ว&quot; จะย้ายเข้าชั้นหนังสือทันที
        </p>
      </div>
      <Suspense fallback={<div className="h-96 skeleton rounded-2xl" />}>
        <Buylist searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Buylist({ searchParams }: { searchParams: PageProps<"/buylist">["searchParams"] }) {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=%2Fbuylist");
  const { days: daysParam } = await searchParams;
  const days = HORIZONS.includes(Number(daysParam)) ? Number(daysParam) : 30;

  const today = todayInBangkok();
  const library = await getLibrary(user);
  const editions = await getShelfEditions(library.followed, library.owned);
  const list = buildBuylist(editions, library.followed, library.owned, today, days);
  const { totals } = list;

  const lookup: LookupSeries[] = editions.map((e) => ({
    id: e.id,
    title: e.series.title_th,
    alt: [e.series.title_en, e.series.title_jp].filter(Boolean).join(" "),
    detail: `${formatLabel[e.format]} · ${e.publisher.name}`,
    volumes: e.volumes.map((v) => ({ number: v.number, state: volumeState(v, library.owned, today) })),
  }));

  return (
    <BuylistProvider>
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="mb-3 text-lg font-semibold">มีเล่มนี้หรือยัง?</h2>
        <OwnedLookup series={lookup} />
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Total label="ขาดอยู่ (ออกแล้ว)" count={totals.missingCount} price={totals.missingPrice} highlight />
        <Total label={`จะออกใน ${days} วัน`} count={totals.upcomingCount} price={totals.upcomingPrice} />
      </div>
      {totals.unknownPrice > 0 && (
        <p className="-mt-5 text-xs text-slate-400">* มี {totals.unknownPrice} เล่มที่ยังไม่รู้ราคา ยอดรวมจริงอาจสูงกว่านี้</p>
      )}

      {library.followed.size === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 p-10 text-center">
          <p className="text-lg font-medium">ยังไม่ได้ติดตามเรื่องไหน</p>
          <p className="mt-1 text-sm text-slate-400">กด &quot;+ ติดตาม&quot; ในหน้าเรื่องที่สะสมอยู่ แล้วรายการต้องซื้อจะขึ้นที่นี่</p>
          <Link href="/search" className="mt-4 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
            ดูทุกเรื่อง
          </Link>
        </div>
      ) : (
        <>
          <BudgetChart months={monthlyBudget(editions, library.followed, library.owned, today)} />
          <Section title="ขาดอยู่" empty="มีครบทุกเล่มที่ออกแล้ว 🎉" groups={list.missing} />
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-semibold">กำลังจะออก</h2>
              <div className="flex rounded-lg border border-slate-800 bg-slate-900 p-0.5 text-sm">
                {HORIZONS.map((d) => (
                  <Link
                    key={d}
                    href={`/buylist?days=${d}`}
                    scroll={false}
                    className={`rounded-md px-3 py-1 ${d === days ? "bg-blue-600 text-white" : "text-slate-400 hover:text-slate-100"}`}
                  >
                    {d} วัน
                  </Link>
                ))}
              </div>
            </div>
            <Section empty={`ไม่มีเล่มที่จะออกใน ${days} วันนี้`} groups={list.upcoming} upcoming />
          </div>
        </>
      )}
    </BuylistProvider>
  );
}

function Section({ title, empty, groups, upcoming = false }: { title?: string; empty: string; groups: BuyGroup[]; upcoming?: boolean }) {
  return (
    <section className="flex flex-col gap-3">
      {title && <h2 className="text-lg font-semibold">{title}</h2>}
      {groups.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-400">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {groups.map((g) => (
            <li key={g.edition.id} className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <div className="flex items-center gap-3">
                <Cover series={g.edition.series} format={g.edition.format} size="sm" />
                <div className="min-w-0 flex-1">
                  <Link href={`/series/${g.edition.series.slug}`} className="font-semibold hover:text-blue-400">
                    {g.edition.series.title_th}
                  </Link>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <FormatBadge format={g.edition.format} />
                    <PublisherName publisher={g.edition.publisher} />
                  </div>
                </div>
                <div className="text-right text-sm">
                  <div className="font-semibold">{g.volumes.length} เล่ม</div>
                  <div className="text-slate-400">{baht(g.subtotal)}</div>
                </div>
              </div>
              {g.volumes.length > 1 && (
                <div className="mt-3 flex justify-end">
                  <BuyAllButton
                    volumeIds={g.volumes.map((v) => v.id)}
                    label={`${g.edition.series.title_th} ${g.volumes.length} เล่ม`}
                    upcoming={upcoming}
                  />
                </div>
              )}
              <ul className="mt-3 divide-y divide-slate-800 border-t border-slate-800">
                {g.volumes.map((v) => (
                  <li key={v.id} className="flex items-center gap-3 py-2">
                    <span className="w-16 font-bold">เล่ม {v.number}</span>
                    <span className={`flex-1 text-sm ${upcoming ? "text-blue-400" : "text-slate-400"}`}>
                      {upcoming ? `ออก ${thaiDate(v.release_date)}` : `ออกเมื่อ ${thaiDate(v.release_date)}`}
                    </span>
                    <span className="text-sm text-slate-400">{baht(v.price)}</span>
                    <BuyButton volumeId={v.id} label={`${g.edition.series.title_th} #${v.number}`} upcoming={upcoming} />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Total({ label, count, price, highlight = false }: { label: string; count: number; price: number; highlight?: boolean }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div className="text-xs text-slate-400">{label}</div>
      <div className={`text-xl font-bold ${highlight && count > 0 ? "text-amber-400" : ""}`}>{count} เล่ม</div>
      <div className="text-sm text-slate-400">{baht(price)}</div>
    </div>
  );
}
