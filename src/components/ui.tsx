import Link from "next/link";
import { checkStalled } from "@/lib/stalled";
import { formatLabel, thaiDate } from "@/lib/format";
import type { SubmissionStatus } from "@/lib/submissions";
import type { EditionDetail, Format, Series } from "@/lib/types";

/** ปกชั่วคราว ใช้แทนรูปปกจริงจนกว่าจะมี cover_url */
export function Cover({ series, size = "md" }: { series: Series; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "w-12 h-16 text-xs", md: "w-full aspect-[3/4] text-lg", lg: "w-40 aspect-[3/4] text-2xl" };
  if (series.cover_url) {
    return (
      // ใช้ <img> ธรรมดา เพราะปกมาจาก CDN ของ AniList ซึ่งย่อขนาดมาให้แล้ว
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={series.cover_url}
        alt={`ปก ${series.title_th}`}
        loading="lazy"
        className={`${sizes[size]} shrink-0 rounded-lg object-cover shadow-sm`}
        style={{ backgroundColor: series.cover_color ?? "#3f3f46" }}
      />
    );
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
  const color = format === "manga" ? "bg-sky-500/15 text-sky-300" : "bg-violet-500/15 text-violet-300";
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${color}`}>{formatLabel[format]}</span>;
}

export function StalledBadge({ edition, today }: { edition: EditionDetail; today: string }) {
  const r = checkStalled(edition.volumes, edition.status, new Date(`${today}T00:00:00Z`));
  if (r.level === "stalled") {
    return (
      <span
        className="rounded-full bg-slate-500/20 px-2 py-0.5 text-xs font-medium text-slate-300"
        title={`ปกติออกทุก ~${r.averageGapDays} วัน ตอนนี้เลยรอบปกติมา ${r.daysOverdue} วัน และยังไม่มีประกาศวันวางขายเล่มถัดไป`}
      >
        ยังไม่มีข่าวเล่มต่อไป
      </span>
    );
  }
  if (r.level === "late") {
    return (
      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300" title={`ควรออกราว ${thaiDate(r.expectedNext)}`}>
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
      className="group flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900 p-3 transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <Cover series={edition.series} />
      <div className="flex flex-wrap gap-1">
        <FormatBadge format={edition.format} />
        <StalledBadge edition={edition} today={today} />
      </div>
      <h3 className="font-semibold leading-snug group-hover:text-blue-400">{edition.series.title_th}</h3>
      <p className="text-xs text-slate-400">{edition.publisher.name}</p>
      <p className="mt-auto text-sm text-slate-300">
        {released.length > 0 ? <>ไทยออกถึงเล่ม {released[released.length - 1].number}</> : "ไทยยังไม่ออก"}
        {edition.series.jp_volumes ? <span className="text-slate-500"> / ญี่ปุ่น {edition.series.jp_volumes}</span> : null}
      </p>
      {next && (
        <p className="text-xs text-blue-400">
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
        <div key={i} className="h-80 animate-pulse rounded-xl bg-slate-800" />
      ))}
    </div>
  );
}

const SUBMISSION_STATUS: Record<SubmissionStatus, { label: string; className: string }> = {
  pending: { label: "รอตรวจ", className: "bg-amber-500/15 text-amber-300" },
  approved: { label: "อนุมัติแล้ว", className: "bg-emerald-500/15 text-emerald-300" },
  rejected: { label: "ไม่อนุมัติ", className: "bg-red-500/15 text-red-300" },
};

export function SubmissionStatusBadge({ status }: { status: SubmissionStatus }) {
  const s = SUBMISSION_STATUS[status];
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${s.className}`}>{s.label}</span>;
}
