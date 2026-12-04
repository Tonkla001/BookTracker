import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Cover, FormatBadge, StalledBadge } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getShelfEditions, todayInBangkok } from "@/lib/data";
import { baht, thaiDate } from "@/lib/format";
import { getLibrary } from "@/lib/library";
import { compressRanges, shelfStatus } from "@/lib/shelf";

export default function ShelfPage() {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl font-bold">ชั้นหนังสือของฉัน</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-slate-800" />}>
        <Shelf />
      </Suspense>
    </div>
  );
}

async function Shelf() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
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
        <Total label="ติดตาม" value={`${library.followed.size} เรื่อง`} />
        <Total label="มีแล้ว" value={`${totals.owned} เล่ม`} />
        <Total label="ยังขาด" value={`${totals.missing} เล่ม`} highlight={totals.missing > 0} />
        <Total label="มูลค่าที่สะสม" value={baht(totals.value)} />
      </div>
      {totals.missing > 0 && (
        <Link href="/buylist" className="-mt-4 self-start text-sm text-blue-400 hover:underline">
          ดูรายการต้องซื้อ พร้อมยอดเงินที่ต้องเตรียม →
        </Link>
      )}

      <ul className="flex flex-col gap-3">
        {rows.map(({ edition, status, following }) => {
          const percent = status.released ? Math.round((status.owned / status.released) * 100) : 0;
          return (
            <li key={edition.id}>
              <Link
                href={`/series/${edition.series.slug}`}
                className="flex gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4 transition hover:shadow-md"
              >
                <Cover series={edition.series} size="sm" />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{edition.series.title_th}</span>
                    <FormatBadge format={edition.format} />
                    <StalledBadge edition={edition} today={today} />
                    {!following && <span className="text-xs text-slate-500">(ไม่ได้ติดตาม)</span>}
                  </div>
                  <div className="text-xs text-slate-400">{edition.publisher.name}</div>
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 rounded-full bg-slate-800">
                      <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${percent}%` }} />
                    </div>
                    <span className="w-24 text-right text-xs text-slate-400">
                      มี {status.owned}/{status.released} เล่ม
                    </span>
                  </div>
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
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}


function Total({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div className="text-xs text-slate-400">{label}</div>
      <div className={`text-xl font-bold ${highlight ? "text-amber-400" : ""}`}>{value}</div>
    </div>
  );
}
