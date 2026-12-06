import Link from "next/link";
import { isFresh } from "@/lib/announcements";
import { formatLabel, thaiDate } from "@/lib/format";
import type { EditionDetail } from "@/lib/types";
import { Cover, FormatBadge, PublisherName } from "./ui";
import { EditionAnnouncementControl } from "./volume-admin";

/**
 * รายการฉบับไทยที่สำนักพิมพ์ประกาศ เรียงตามที่ส่งมา (ประกาศล่าสุดก่อน)
 * แต่ละแถว: วันประกาศ ปก ชื่อเรื่อง สำนักพิมพ์ เล่มแรกที่มีข้อมูล และลิงก์ไปประกาศทางการ (เปิดแท็บใหม่)
 * ลิงก์หน้าเรื่องกับลิงก์ประกาศแยกกัน ไม่ซ้อน <a> ในกัน
 * admin: แสดงปุ่ม "แก้ไข" วันประกาศ/ลิงก์ (และเอาออกจากหน้าประกาศ) ท้ายแถว ฝั่งเซิร์ฟเวอร์เช็กสิทธิ์ซ้ำทุกครั้ง
 * ไม่มีปุ่มลบทั้งฉบับในรายการนี้ เพราะลบเล่ม การติดตาม และเล่มที่ผู้ใช้มีตามไปด้วย (ใช้ปุ่ม "ลบฉบับ" ในหน้าเรื่อง)
 */
export function AnnouncementList({
  editions,
  today,
  admin = false,
}: {
  editions: EditionDetail[];
  today: string;
  admin?: boolean;
}) {
  return (
    <ul className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-900">
      {editions.map((e) => {
        const first = e.volumes[0];
        const fresh = isFresh(e.announced_on, today);
        return (
          <li key={e.id} className="flex items-center gap-3 p-3 sm:gap-4">
            <div className="flex w-14 shrink-0 flex-col items-center gap-1 text-center sm:w-24">
              <div className="text-sm font-bold text-blue-400 sm:text-base">
                {thaiDate(e.announced_on ?? null)}
              </div>
              {fresh && (
                <span className="whitespace-nowrap rounded-full bg-blue-500/15 px-2 py-0.5 text-[11px] font-semibold text-blue-300">
                  ใหม่
                </span>
              )}
            </div>
            <Link
              href={`/series/${e.series.slug}`}
              className="group flex min-w-0 flex-1 items-center gap-3 sm:gap-4"
            >
              <Cover series={e.series} format={e.format} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="line-clamp-2 font-medium group-hover:underline">
                  {e.series.title_th}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                  <PublisherName publisher={e.publisher} />
                  <FormatBadge format={e.format} />
                </div>
                {first && (
                  <div className="mt-0.5 text-xs text-slate-400">
                    เล่ม {first.number}{" "}
                    {first.release_date
                      ? `วางขาย ${thaiDate(first.release_date)}`
                      : "ยังไม่ประกาศวันวางขาย"}
                  </div>
                )}
              </div>
            </Link>
            <div className="flex shrink-0 flex-col items-end gap-1">
              {e.announcement_url && (
                <a
                  href={e.announcement_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`ประกาศของ ${e.series.title_th} (เปิดแท็บใหม่)`}
                  className="shrink-0 whitespace-nowrap rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                >
                  ประกาศ ↗
                </a>
              )}
              {admin && (
                <EditionAnnouncementControl
                  editionId={e.id}
                  announcedOn={e.announced_on ?? null}
                  announcementUrl={e.announcement_url ?? null}
                  label={`${e.series.title_th} (${formatLabel[e.format]})`}
                  trigger="แก้ไข"
                />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
