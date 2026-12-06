import Link from "next/link";
import { checkStalled } from "@/lib/stalled";
import { countdownLabel, daysUntil, formatLabel, thaiDate } from "@/lib/format";
import { coverPalette } from "@/lib/cover";
import { isSamplePublisher, publisherLabel } from "@/lib/sample-data";
import type { SubmissionStatus } from "@/lib/submissions";
import type { EditionDetail, Format, Series, Volume } from "@/lib/types";
import { FollowBookmark } from "./follow-bookmark";

/** สีเน้นของเรื่อง (แสงการ์ด สันหนังสือ หัวหน้าเรื่อง) คำนวณจาก slug เหมือนสีปกที่เว็บสร้าง */
export function accentColor(series: Series, format?: Format): string {
  return coverPalette(series.slug, format).accent;
}

/** ป้ายบอกว่าเป็นข้อมูลสมมติ (สำนักพิมพ์ วันที่ และราคาไม่ใช่ของจริง) */
export function SampleBadge({ long = false }: { long?: boolean }) {
  return (
    <span
      title="สำนักพิมพ์ วันวางขาย และราคาของฉบับนี้เป็นข้อมูลสมมติ ไว้โชว์การทำงานของเว็บ"
      className="whitespace-nowrap rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300 ring-1 ring-amber-400/30"
    >
      {long ? "ข้อมูลตัวอย่าง (สมมติ)" : "ข้อมูลตัวอย่าง"}
    </span>
  );
}

/** ชื่อสำนักพิมพ์ ถ้าเป็นข้อมูลสมมติจะมีป้ายต่อท้าย */
export function PublisherName({ publisher }: { publisher: { name: string } }) {
  if (!isSamplePublisher(publisher)) return <>{publisher.name}</>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {publisherLabel(publisher)} <SampleBadge />
    </span>
  );
}

const COVER_SIZES = {
  sm: "w-12 h-16",
  md: "w-full aspect-[3/4]",
  lg: "w-40 aspect-[3/4]",
  /** ปกเล็กที่เลื่อนอยู่หลังกล่องค้นหาในหน้าแรก */
  tile: "h-36 w-24",
} as const;

const COVER_TEXT = {
  sm: { title: "text-sm", sub: "", label: "", pad: "" },
  md: { title: "text-lg sm:text-xl", sub: "text-xs", label: "text-[10px]", pad: "p-3 pl-[13%]" },
  lg: { title: "text-lg", sub: "text-xs", label: "text-[10px]", pad: "p-3 pl-[13%]" },
  tile: { title: "text-xs", sub: "", label: "text-[8px]", pad: "p-2 pl-[14%]" },
} as const;

/**
 * ปกหนังสือ: ถ้าสำนักพิมพ์อนุญาตให้ใช้ปกจริง (series.cover_url) แสดงรูปนั้น
 * ไม่อย่างนั้นวาดปกขึ้นเองจากชื่อเรื่อง ไม่ใช้ภาพของใคร (ไม่ดึงปกจาก AniList หรือเว็บอื่น เพราะปกเป็นลิขสิทธิ์ของสำนักพิมพ์/นักวาด)
 * ปกที่วาดเอง: สีจาก slug, มังงะมีลายเม็ดสกรีน นิยายมีลายเส้นบรรทัด, แถบสันด้านซ้าย, ชื่อไทยและชื่ออังกฤษ
 */
export function Cover({ series, format, size = "md" }: { series: Series; format?: Format; size?: keyof typeof COVER_SIZES }) {
  if (series.cover_url) {
    return (
      // ใช้ <img> ธรรมดา รูปปกที่ได้รับอนุญาตย่อขนาดมาแล้ว
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={series.cover_url}
        alt={`ปก ${series.title_th}`}
        loading="lazy"
        className={`${COVER_SIZES[size]} shrink-0 rounded-lg bg-slate-800 object-cover shadow-sm`}
      />
    );
  }
  const p = coverPalette(series.slug, format);
  const t = COVER_TEXT[size];
  const texture =
    format === "ln"
      ? { backgroundImage: "repeating-linear-gradient(0deg, rgb(255 255 255 / 0.16) 0 1px, transparent 1px 9px)" }
      : { backgroundImage: "radial-gradient(rgb(255 255 255 / 0.32) 1px, transparent 1.5px)", backgroundSize: "7px 7px" };
  return (
    <div
      role="img"
      aria-label={`ปก ${series.title_th}`}
      className={`${COVER_SIZES[size]} relative shrink-0 overflow-hidden rounded-lg text-white shadow-inner`}
      style={{ background: `linear-gradient(160deg, ${p.from}, ${p.to})` }}
    >
      <span aria-hidden="true" className="absolute inset-0 opacity-60" style={{ ...texture, maskImage: "linear-gradient(200deg, black, transparent 70%)" }} />
      {/* แถบสันหนังสือด้านซ้าย */}
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[7%] bg-black/35 shadow-[inset_-1px_0_0_rgb(255_255_255/0.18)]" />
      <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-white/10" />
      {size === "sm" ? (
        <span aria-hidden="true" className={`relative flex h-full items-center justify-center pl-[7%] font-bold ${t.title}`}>
          {series.title_th.slice(0, 2)}
        </span>
      ) : (
        <span aria-hidden="true" className={`relative flex h-full flex-col justify-between ${t.pad}`}>
          <span className={`font-semibold uppercase tracking-[0.2em] text-white/70 ${t.label}`}>
            {format === "ln" ? "Light Novel" : format === "manga" ? "Manga" : "NextVol"}
          </span>
          <span className="flex flex-col gap-1">
            <span className={`line-clamp-4 font-black leading-tight drop-shadow ${t.title}`}>{series.title_th}</span>
            {t.sub && series.title_en && <span className={`line-clamp-2 text-white/70 ${t.sub}`}>{series.title_en}</span>}
          </span>
        </span>
      )}
    </div>
  );
}

/** ป้ายนับถอยหลังถึงวันวางขาย: วันนี้ = เรืองแสง, ภายใน 7 วัน = เหลือง, ไกลกว่านั้น = เทา */
export function CountdownBadge({ date, today }: { date: string | null; today: string }) {
  if (!date) return null;
  const days = daysUntil(date, today);
  const label = countdownLabel(days);
  if (!label) return null;
  const look =
    days === 0
      ? "bg-blue-500 text-white shadow-[0_0_12px_rgb(59_130_246/0.8)] animate-pulse"
      : days <= 7
        ? "bg-amber-400/15 text-amber-300"
        : "bg-slate-500/15 text-slate-400";
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${look}`}>{label}</span>;
}

export function FormatBadge({ format }: { format: Format }) {
  const color = format === "manga" ? "bg-sky-500/15 text-sky-300" : "bg-violet-500/15 text-violet-300";
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${color}`}>{formatLabel[format]}</span>;
}

/**
 * ป้ายบอกว่าเล่มต่อไปยังไม่ประกาศ ใช้คำกลาง ๆ ที่บอกข้อเท็จจริงฝั่งผู้อ่าน (รอข่าว)
 * ไม่ใช้คำอย่าง "ช้ากว่าปกติ" ที่อ่านแล้วเหมือนตำหนิสำนักพิมพ์ รอบออกเฉลี่ยยังดูได้ในคำอธิบายเมื่อชี้ และในหน้าเรื่อง
 */
export function StalledBadge({ edition, today }: { edition: EditionDetail; today: string }) {
  const r = checkStalled(edition.volumes, edition.status, new Date(`${today}T00:00:00Z`));
  if (r.level === "stalled") {
    return (
      <span
        className="rounded-full bg-slate-500/20 px-2 py-0.5 text-xs font-medium text-slate-300"
        title={`ยังไม่มีประกาศวันวางขายเล่มถัดไป (ที่ผ่านมาออกเฉลี่ยทุก ~${r.averageGapDays} วัน)`}
      >
        ยังไม่มีข่าวเล่มต่อไป
      </span>
    );
  }
  if (r.level === "late") {
    return (
      <span
        className="rounded-full bg-teal-500/15 px-2 py-0.5 text-xs font-medium text-teal-300"
        title={`ที่ผ่านมาออกเฉลี่ยทุก ~${r.averageGapDays} วัน เล่มต่อไปน่าจะออกราว ${thaiDate(r.expectedNext)} ยังไม่มีประกาศวันวางขาย`}
      >
        ถึงรอบเล่มใหม่แล้ว
      </span>
    );
  }
  return null;
}

/**
 * การ์ดฉบับแปลไทยหนึ่งฉบับ ใช้ในหน้าแรกและหน้าค้นหา
 * followed: เรื่องที่ผู้ใช้ติดตาม (null = ยังไม่ล็อกอิน, ไม่ส่งมา = ไม่แสดงปุ่มบุ๊กมาร์ก)
 * ปุ่มบุ๊กมาร์กอยู่นอกลิงก์ของการ์ด เพราะปุ่มซ้อนในลิงก์ผิดหลัก HTML และโปรแกรมอ่านหน้าจอกดไม่ได้
 */
export function EditionCard({ edition, today, followed }: { edition: EditionDetail; today: string; followed?: Set<number> | null }) {
  const released = edition.volumes.filter((v) => v.release_date && v.release_date <= today);
  const next = edition.volumes.find((v) => !v.release_date || v.release_date > today);
  return (
    <div
      className="card-glow reveal group relative flex flex-col rounded-xl border border-slate-800 bg-slate-900"
      style={{ "--glow": accentColor(edition.series, edition.format) } as React.CSSProperties}
    >
      <Link href={`/series/${edition.series.slug}`} className="flex flex-1 flex-col gap-2 rounded-xl p-3">
        <div className="shine rounded-lg">
          <div className="transition-transform duration-500 group-hover:scale-105">
            <Cover series={edition.series} format={edition.format} />
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          <FormatBadge format={edition.format} />
          <StalledBadge edition={edition} today={today} />
          {isSamplePublisher(edition.publisher) && <SampleBadge />}
        </div>
        <h3 className="font-semibold leading-snug group-hover:text-blue-400">{edition.series.title_th}</h3>
        <p className="text-xs text-slate-400">{publisherLabel(edition.publisher)}</p>
        <p className="mt-auto text-sm text-slate-300">
          {released.length > 0 ? <>ไทยออกถึงเล่ม {released[released.length - 1].number}</> : "ไทยยังไม่ออก"}
          {edition.series.jp_volumes ? <span className="text-slate-400"> / ญี่ปุ่น {edition.series.jp_volumes}</span> : null}
        </p>
        {next && (
          <p className="text-xs text-blue-400">
            เล่ม {next.number}: {thaiDate(next.release_date)}
          </p>
        )}
      </Link>
      {followed !== undefined && (
        <div className="absolute right-5 top-5 z-10">
          <FollowBookmark
            editionId={edition.id}
            label={`${edition.series.title_th} (${formatLabel[edition.format]})`}
            following={followed === null ? null : followed.has(edition.id)}
          />
        </div>
      )}
    </div>
  );
}

/**
 * แถบสันหนังสือ หนึ่งแท่งต่อหนึ่งเล่ม: เขียว = มีแล้ว, เทา = ออกแล้วแต่ยังไม่มี, เส้นประ = ยังไม่ออก
 * owned เป็น null เมื่อยังไม่ได้ล็อกอิน (แสดงแค่ออกแล้ว/ยังไม่ออก)
 */
export function VolumeSpines({
  volumes,
  today,
  owned,
  accent,
  size = "md",
}: {
  volumes: Volume[];
  today: string;
  owned: Set<number> | null;
  accent: string;
  size?: "sm" | "md";
}) {
  const heights = size === "sm" ? ["h-4", "h-5", "h-[18px]"] : ["h-8", "h-9", "h-10"];
  const width = size === "sm" ? "w-1.5" : "w-3";
  return (
    <div className={`flex flex-wrap items-end ${size === "sm" ? "gap-0.5" : "gap-1"}`} aria-hidden="true">
      {volumes.map((v, i) => {
        const released = v.release_date !== null && v.release_date <= today;
        const mine = owned?.has(v.id) ?? false;
        const label = !released ? "ยังไม่ออก" : owned === null ? "ออกแล้ว" : mine ? "มีแล้ว" : "ยังไม่มี";
        const look = !released
          ? "border border-dashed border-blue-400/60"
          : mine
            ? "bg-emerald-400"
            : owned === null
              ? ""
              : "bg-slate-700";
        return (
          <span
            key={v.id}
            title={`เล่ม ${v.number} · ${label}`}
            className={`${width} ${heights[v.number % 3]} animate-rise rounded-[2px] ${look}`}
            style={{
              animationDelay: `${Math.min(i, 60) * 15}ms`,
              ...(released && owned === null ? { backgroundColor: accent } : {}),
            }}
          />
        );
      })}
    </div>
  );
}

export function CardGridSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-80 skeleton rounded-xl" />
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
