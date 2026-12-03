import Link from "next/link";
import { checkStalled } from "@/lib/stalled";
import { formatLabel, thaiDate } from "@/lib/format";
import type { EditionDetail, Format, Series } from "@/lib/types";

/** ปกชั่วคราว ใช้แทนรูปปกจริงจนกว่าจะมี cover_url */
export function Cover({ series, size = "md" }: { series: Series; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "w-12 h-16 text-xs", md: "w-full aspect-[3/4] text-lg", lg: "w-40 aspect-[3/4] text-2xl" };
  if (series.cover_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={series.cover_url} alt={series.title_th} className={`${sizes[size]} rounded-lg object-cover`} />;
  }
  const hue = [...series.slug].reduce((h, c) => h + c.charCodeAt(0), 0) % 360;
  return (
    <div
      className={`${sizes[size]} shrink-0 rounded-lg flex items-center justify-center p-2 text-center font-bold text-white shadow-inner`}
      style={{ background: `linear-gradient(135deg, hsl(${hue} 65% 45%), hsl(${(hue + 50) % 360} 70% 30%))` }}
    >
      {size === "sm" ? series.title_th.slice(0, 2) : series.title_th}
    </div>
  );
}

export function FormatBadge({ format }: { format: Format }) {
  const color = format === "manga" ? "bg-sky-100 text-sky-800" : "bg-violet-100 text-violet-800";
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${color}`}>{formatLabel[format]}</span>;
}

export function StalledBadge({ edition, today }: { edition: EditionDetail; today: string }) {
  const r = checkStalled(edition.volumes, edition.status, new Date(`${today}T00:00:00Z`));
  if (r.level === "stalled") {
    return (
      <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800" title={`ปกติออกทุก ~${r.averageGapDays} วัน`}>
        ⚠ อาจโดนดอง (เลยกำหนด {r.daysOverdue} วัน)
      </span>
    );
  }
  if (r.level === "late") {
    return (
      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800" title={`ควรออกราว ${thaiDate(r.expectedNext)}`}>
        ช้ากว่ารอบปกติ {r.daysOverdue} วัน
      </span>
    );
  }
  return null;
}

/** การ์ดฉบับแปลไทยหนึ่งฉบับ ใช้ในหน้าแรกและหน้าค้นหา */
export function EditionCard({ edition, today }: { edition: EditionDetail; today: string }) {
  const released = edition.volumes.filter((v) => v.release_date && v.release_date <= today);
  const next = edition.volumes.find((v) => !v.release_date || v.release_date > today);
  return (
    <Link
      href={`/series/${edition.series.slug}`}
      className="group flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-3 transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <Cover series={edition.series} />
      <div className="flex flex-wrap gap-1">
        <FormatBadge format={edition.format} />
        <StalledBadge edition={edition} today={today} />
      </div>
      <h3 className="font-semibold leading-snug group-hover:text-rose-600">{edition.series.title_th}</h3>
      <p className="text-xs text-zinc-500">{edition.publisher.name}</p>
      <p className="mt-auto text-sm text-zinc-700">
        ไทยออกแล้ว {released.length} เล่ม
        {edition.series.jp_volumes ? <span className="text-zinc-400"> / ญี่ปุ่น {edition.series.jp_volumes}</span> : null}
      </p>
      {next && (
        <p className="text-xs text-rose-600">
          เล่ม {next.number}: {thaiDate(next.release_date)}
        </p>
      )}
    </Link>
  );
}

export function CardGridSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-80 animate-pulse rounded-xl bg-zinc-200" />
      ))}
    </div>
  );
}
