import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Bookshelf } from "@/components/bookshelf";
import { CompletionWatcher, CountUp } from "@/components/fx";
import { Icon, type IconName } from "@/components/icons";
import { ShareCardButton } from "@/components/share-card";
import { accentColor, Cover, FormatBadge, PublisherName, StalledBadge, VolumeSpines } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getShelfEditions, todayInBangkok } from "@/lib/data";
import { thaiDate } from "@/lib/format";
import { getLibrary } from "@/lib/library";
import { compressRanges, shelfStatus } from "@/lib/shelf";

export default function ShelfPage(props: PageProps<"/shelf">) {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl font-bold">ชั้นหนังสือของฉัน</h1>
      <Suspense fallback={<div className="h-64 skeleton rounded-2xl" />}>
        <Shelf searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Shelf({ searchParams }: { searchParams: PageProps<"/shelf">["searchParams"] }) {
  await connection();
  const { view } = await searchParams;
  const shelfView = view === "shelf";
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=%2Fshelf");
  const today = todayInBangkok();
  const library = await getLibrary(user);

  const editions = await getShelfEditions(library.followed, library.owned);
  const rows = editions
    .map((e) => ({ edition: e, status: shelfStatus(e.volumes, library.owned, today), following: library.followed.has(e.id) }))
    .sort((a, b) => (a.status.next?.release_date ?? "9999").localeCompare(b.status.next?.release_date ?? "9999"));

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-700 p-10 text-center">
        <p className="text-lg font-medium">ชั้นหนังสือยังว่างอยู่</p>
        <p className="mt-1 text-sm text-slate-400">ไปที่หน้าเรื่องที่ชอบ แล้วกด &quot;+ ติดตาม&quot; หรือติ๊กเล่มที่มีแล้ว</p>
        <Link href="/search" className="mt-4 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
          ดูทุกเรื่อง
        </Link>
      </div>
    );
  }

  const totals = rows.reduce(
    (t, r) => ({
      owned: t.owned + r.status.owned,
      missing: t.missing + r.status.missing.length,
      value: t.value + r.status.ownedValue,
    }),
    { owned: 0, missing: 0, value: 0 },
  );

  return (
    <>
      {user.guest && (
        <p className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-4 text-sm text-slate-300">
          นี่คือบัญชีทดลอง ใส่เรื่องตัวอย่างไว้ให้ 3 เรื่องแล้ว ลองกดติดตามเรื่องอื่น ติ๊กเล่มที่มี หรือเปิด{" "}
          <Link href="/buylist" className="text-blue-400 hover:underline">
            หน้าต้องซื้อ
          </Link>{" "}
          ได้เลย ออกจากระบบแล้วข้อมูลจะหายไป
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Total label="ติดตาม" icon="bookmark" value={<CountUp value={library.followed.size} suffix=" เรื่อง" />} />
        <Total label="มีแล้ว" icon="check" value={<CountUp value={totals.owned} suffix=" เล่ม" />} />
        <Total label="ยังขาด" icon="cart" value={<CountUp value={totals.missing} suffix=" เล่ม" />} highlight={totals.missing > 0} />
        <Total label="มูลค่าที่สะสม" icon="wallet" value={<CountUp value={totals.value} kind="baht" />} />
      </div>
      {totals.missing > 0 && (
        <Link href="/buylist" className="-mt-4 self-start text-sm text-blue-400 hover:underline">
          ดูรายการต้องซื้อ พร้อมยอดเงินที่ต้องเตรียม →
        </Link>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-lg border border-slate-800 bg-slate-900 p-0.5 text-sm">
          <ViewTab href="/shelf" active={!shelfView} label="รายการ" />
          <ViewTab href="/shelf?view=shelf" active={shelfView} label="ชั้นวาง" />
        </div>
        {totals.owned > 0 && <ShareCardButton />}
      </div>

      {shelfView ? (
        <Bookshelf editions={rows.map((r) => r.edition)} owned={library.owned} today={today} />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map(({ edition, status, following }) => {
            const ownedReleased = status.released - status.missing.length;
            const percent = status.released ? Math.round((ownedReleased / status.released) * 100) : 0;
            const complete = status.released > 0 && status.missing.length === 0;
            const accent = accentColor(edition.series, edition.format);
            return (
              <li key={edition.id} className="reveal">
                <CompletionWatcher editionId={edition.id} complete={complete} color={accent} title={edition.series.title_th} />
                <Link
                  href={`/series/${edition.series.slug}`}
                  className={`card-glow group flex items-center gap-4 rounded-xl border bg-slate-900 p-4 ${
                    complete ? "border-amber-400/40 bg-gradient-to-r from-amber-500/[0.07] to-slate-900" : "border-slate-800"
                  }`}
                  style={{ "--glow": accent } as React.CSSProperties}
                >
                  <div className="shine self-start rounded-lg">
                    <Cover series={edition.series} format={edition.format} size="sm" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{edition.series.title_th}</span>
                      <FormatBadge format={edition.format} />
                      <StalledBadge edition={edition} today={today} />
                      {complete && (
                        <span className="flex items-center gap-1 rounded-full bg-amber-400/15 px-2 py-0.5 text-xs font-medium text-amber-300">
                          <Icon name="trophy" className="h-3.5 w-3.5" />
                          เก็บครบ
                        </span>
                      )}
                      {!following && <span className="text-xs text-slate-400">(ไม่ได้ติดตาม)</span>}
                    </div>
                    <div className="text-xs text-slate-400"><PublisherName publisher={edition.publisher} /></div>
                    <VolumeSpines volumes={edition.volumes} today={today} owned={library.owned} accent={accent} size="sm" />
                    <div className="flex flex-wrap gap-x-4 text-sm">
                      {status.missing.length > 0 ? (
                        <span className="text-amber-400">ขาดเล่ม {compressRanges(status.missing)}</span>
                      ) : (
                        status.released > 0 && <span className="text-emerald-400">มีครบทุกเล่มที่ออกแล้ว</span>
                      )}
                      {status.next && (
                        <span className="text-blue-400">
                          เล่ม {status.next.number}: {thaiDate(status.next.release_date)}
                        </span>
                      )}
                    </div>
                  </div>
                  <ProgressRing percent={percent} complete={complete} label={`มี ${ownedReleased}/${status.released} เล่ม`} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function ViewTab({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "page" : undefined}
      className={`rounded-md px-3 py-1 ${active ? "bg-blue-600 text-white" : "text-slate-400 hover:text-slate-100"}`}
    >
      {label}
    </Link>
  );
}

function Total({ label, value, icon, highlight = false }: { label: string; value: React.ReactNode; icon: IconName; highlight?: boolean }) {
  return (
    <div className="reveal rounded-xl border border-slate-800 bg-gradient-to-br from-slate-900 to-slate-900/40 p-4">
      <div className="flex items-center justify-between text-xs text-slate-400">
        {label}
        <Icon name={icon} className={`h-[18px] w-[18px] ${highlight ? "text-amber-400/80" : "text-slate-400"}`} />
      </div>
      <div className={`text-xl font-bold tabular-nums ${highlight ? "text-amber-400" : ""}`}>{value}</div>
    </div>
  );
}

/** วงแหวนความคืบหน้า: เขียวระหว่างสะสม เปลี่ยนเป็นทองเมื่อครบ */
function ProgressRing({ percent, complete, label }: { percent: number; complete: boolean; label: string }) {
  const r = 22;
  const circumference = 2 * Math.PI * r;
  const color = complete ? "#fbbf24" : "#34d399";
  return (
    <div className="relative h-14 w-14 shrink-0" role="img" title={label} aria-label={label}>
      <svg viewBox="0 0 56 56" className="h-14 w-14 -rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" stroke="#1e293b" strokeWidth="5" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - percent / 100)}
          className="transition-[stroke-dashoffset] duration-700"
          style={{ filter: complete ? `drop-shadow(0 0 4px ${color})` : undefined }}
        />
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center text-xs font-bold ${complete ? "text-amber-300" : ""}`}>
        {complete ? "✓" : `${percent}%`}
      </span>
    </div>
  );
}
