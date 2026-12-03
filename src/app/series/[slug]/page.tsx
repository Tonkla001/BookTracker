import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { markAllReleasedOwned, toggleFollow, toggleOwned } from "@/app/actions";
import { SubmitButton } from "@/components/buttons";
import { Cover, FormatBadge, StalledBadge } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getLibrary, type Library } from "@/lib/library";
import { getSeriesBySlug, todayInBangkok } from "@/lib/data";
import { baht, statusLabel, thaiDate } from "@/lib/format";
import { checkStalled } from "@/lib/stalled";
import type { EditionDetail } from "@/lib/types";

export default function SeriesPage(props: PageProps<"/series/[slug]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-zinc-200" />}>
      <SeriesDetail params={props.params} />
    </Suspense>
  );
}

async function SeriesDetail({ params }: { params: PageProps<"/series/[slug]">["params"] }) {
  await connection();
  const { slug } = await params;
  const data = await getSeriesBySlug(slug);
  if (!data) notFound();
  const { series, editions } = data;
  const today = todayInBangkok();
  const user = await getCurrentUser();
  const library = user ? await getLibrary(user) : null;

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-6 sm:flex-row">
        <Cover series={series} size="lg" />
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold">{series.title_th}</h1>
          {series.title_en && <p className="text-zinc-600">{series.title_en}</p>}
          {series.title_jp && <p className="text-zinc-400">{series.title_jp}</p>}
          {series.author && <p className="mt-2 text-sm">ผู้แต่ง: {series.author}</p>}
          {series.jp_volumes && <p className="text-sm">ต้นฉบับญี่ปุ่น: {series.jp_volumes} เล่ม</p>}
        </div>
      </section>

      {editions.map((e) => (
        <EditionSection key={e.id} edition={e} today={today} jpVolumes={series.jp_volumes ?? null} library={library} />
      ))}
    </div>
  );
}

function EditionSection({
  edition,
  today,
  jpVolumes,
  library,
}: {
  edition: EditionDetail;
  today: string;
  jpVolumes: number | null;
  /** null = ยังไม่ได้ล็อกอิน */
  library: Library | null;
}) {
  const following = library?.followed.has(edition.id) ?? false;
  const ownedCount = library ? edition.volumes.filter((v) => library.owned.has(v.id)).length : 0;
  const released = edition.volumes.filter((v) => v.release_date && v.release_date <= today).length;
  const stalled = checkStalled(edition.volumes, edition.status, new Date(`${today}T00:00:00Z`));
  const progress = jpVolumes ? Math.min(100, Math.round((released / jpVolumes) * 100)) : null;

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <FormatBadge format={edition.format} />
        <h2 className="text-lg font-bold">{edition.publisher.name}</h2>
        <span className="text-sm text-zinc-500">· {statusLabel[edition.status]}</span>
        <StalledBadge edition={edition} today={today} />
        <div className="ml-auto flex items-center gap-2">
          {library ? (
            <>
              {ownedCount < released && (
                <form action={markAllReleasedOwned}>
                  <input type="hidden" name="editionId" value={edition.id} />
                  <SubmitButton className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50">
                    มีครบทุกเล่มที่ออกแล้ว
                  </SubmitButton>
                </form>
              )}
              <form action={toggleFollow}>
                <input type="hidden" name="editionId" value={edition.id} />
                <input type="hidden" name="on" value={following ? "0" : "1"} />
                <SubmitButton
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                    following ? "bg-rose-50 text-rose-700 hover:bg-rose-100" : "bg-rose-600 text-white hover:bg-rose-700"
                  }`}
                >
                  {following ? "✓ กำลังติดตาม" : "+ ติดตาม"}
                </SubmitButton>
              </form>
            </>
          ) : (
            <Link href="/login" className="rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700">
              + ติดตาม
            </Link>
          )}
        </div>
      </div>

      <div className="mb-4 grid gap-3 text-sm sm:grid-cols-3">
        <Stat label="ไทยออกแล้ว" value={library ? `${released} เล่ม (คุณมี ${ownedCount})` : `${released} เล่ม`} />
        <Stat label="ออกเฉลี่ยทุก" value={stalled.averageGapDays ? `${stalled.averageGapDays} วัน` : "-"} />
        <Stat
          label="เล่มถัดไปควรออกราว"
          value={edition.status === "ongoing" && stalled.expectedNext ? thaiDate(stalled.expectedNext) : "-"}
        />
      </div>

      {progress !== null && (
        <div className="mb-5">
          <div className="mb-1 flex justify-between text-xs text-zinc-500">
            <span>ตามต้นฉบับญี่ปุ่น</span>
            <span>
              {released}/{jpVolumes} เล่ม ({progress}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-zinc-100">
            <div className="h-2 rounded-full bg-rose-500" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      <table className="w-full text-sm">
        <thead className="text-left text-zinc-500">
          <tr className="border-b border-zinc-100">
            <th className="py-2 font-normal">เล่ม</th>
            <th className="py-2 font-normal">วันวางขาย</th>
            <th className="py-2 text-right font-normal">ราคา</th>
            {library && <th className="w-24 py-2 text-right font-normal">ของฉัน</th>}
          </tr>
        </thead>
        <tbody>
          {edition.volumes.map((v) => {
            const upcoming = !v.release_date || v.release_date > today;
            return (
              <tr key={v.id} className={`border-b border-zinc-50 ${upcoming ? "text-rose-600" : ""}`}>
                <td className="py-2">เล่ม {v.number}</td>
                <td className="py-2">
                  {thaiDate(v.release_date)}
                  {upcoming && <span className="ml-2 rounded bg-rose-50 px-1.5 text-xs">เร็ว ๆ นี้</span>}
                </td>
                <td className="py-2 text-right">{baht(v.price)}</td>
                {library && (
                  <td className="py-2 text-right">
                    {!upcoming && <OwnedToggle volumeId={v.id} owned={library.owned.has(v.id)} />}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-zinc-50 p-3">
      <div className="text-xs text-zinc-500">{label}</div>
      <div className="font-semibold">{value}</div>
    </div>
  );
}

function OwnedToggle({ volumeId, owned }: { volumeId: number; owned: boolean }) {
  return (
    <form action={toggleOwned}>
      <input type="hidden" name="volumeId" value={volumeId} />
      <input type="hidden" name="on" value={owned ? "0" : "1"} />
      <SubmitButton
        title={owned ? "กดเพื่อเอาออก" : "กดเมื่อซื้อเล่มนี้แล้ว"}
        className={`rounded-md px-2 py-0.5 text-xs font-medium ${
          owned ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200" : "border border-zinc-300 text-zinc-500 hover:bg-zinc-50"
        }`}
      >
        {owned ? "✓ มีแล้ว" : "ยังไม่มี"}
      </SubmitButton>
    </form>
  );
}
