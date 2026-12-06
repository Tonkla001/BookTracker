import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { AnnouncementList } from "@/components/announcements";
import { GuestButton } from "@/components/GuestButton";
import { SearchBox } from "@/components/SearchBox";
import { CardGridSkeleton, CountdownBadge, Cover, EditionCard, FormatBadge, PublisherName } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getFollowedForCards } from "@/lib/library";
import { getAnnouncements, getRecentVolumes, getUpcomingVolumes, searchEditions, todayInBangkok } from "@/lib/data";
import { realFirst } from "@/lib/sample-data";
import { baht, thaiDate } from "@/lib/format";
import type { UpcomingVolume } from "@/lib/types";

export default function Home() {
  return (
    <div className="flex flex-col gap-12">
      <section className="relative isolate flex flex-col items-start gap-4 overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-blue-800 to-blue-950 p-8 text-white">
        <Suspense>
          <CoverMarquee />
        </Suspense>
        <h1 className="text-3xl font-bold sm:text-4xl">สนพ. ไหนประกาศลิขสิทธิ์เรื่องใหม่อะไรบ้าง?</h1>
        <p className="max-w-xl text-blue-100">
          รวมประกาศมังงะและไลท์โนเวลฉบับแปลไทยของแต่ละสำนักพิมพ์ไว้ในที่เดียว ทุกรายการมีลิงก์กลับไปที่ประกาศทางการ
        </p>
        <SearchBox />
        <Suspense>
          <GuestCta />
        </Suspense>
      </section>

      <section>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-xl font-bold">ลิขสิทธิ์ใหม่ล่าสุด</h2>
          <Link href="/announcements" className="text-sm text-blue-400 hover:underline">
            ดูประกาศทั้งหมด →
          </Link>
        </div>
        <Suspense fallback={<div className="h-48 skeleton rounded-xl" />}>
          <LatestAnnouncements />
        </Suspense>
      </section>

      <section>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-xl font-bold">วางขายใน 60 วันนี้</h2>
          <Link href="/calendar" className="text-sm text-blue-400 hover:underline">
            ดูปฏิทิน →
          </Link>
        </div>
        <Suspense fallback={<div className="h-48 skeleton rounded-xl" />}>
          <Upcoming />
        </Suspense>
      </section>

      <section>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-xl font-bold">ทุกเรื่อง</h2>
          <Link href="/search" className="text-sm text-blue-400 hover:underline">
            ดูทั้งหมด →
          </Link>
        </div>
        <Suspense fallback={<CardGridSkeleton />}>
          <AllEditions />
        </Suspense>
      </section>
    </div>
  );
}

/** ปกเรื่องต่าง ๆ เลื่อนช้า ๆ อยู่หลังกล่องค้นหา (ตกแต่งอย่างเดียว โปรแกรมอ่านหน้าจอข้ามไป) */
async function CoverMarquee() {
  await connection();
  // หนึ่งปกต่อหนึ่งฉบับ (มังงะกับนิยายของเรื่องเดียวกันสีต่างกัน) ปกเป็นแบบที่เว็บวาดเอง ไม่ใช้ภาพของใคร
  const covers = await searchEditions();
  if (covers.length < 3) return null;
  // ให้แต่ละแถวมีอย่างน้อย 8 ปก จะได้ไม่เห็นช่องว่างตอนเลื่อน
  const fill = (list: typeof covers) => {
    let out = list;
    while (out.length < 8) out = [...out, ...list];
    return out;
  };
  const half = Math.ceil(covers.length / 2);
  const rows = [fill(covers.slice(0, half)), fill(covers.length > 3 ? covers.slice(half) : covers)];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-full opacity-25 sm:w-3/5 sm:opacity-45"
      style={{ maskImage: "linear-gradient(to right, transparent, black 45%)" }}
    >
      <div className="flex h-full -rotate-6 scale-125 flex-col justify-center gap-3">
        {rows.map((row, i) => (
          <div key={i} className="flex w-max gap-3 animate-marquee" style={{ animationDirection: i ? "reverse" : "normal" }}>
            {[...row, ...row].map((e, j) => (
              <div key={j} className="shadow-lg">
                <Cover series={e.series} format={e.format} size="tile" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** คนที่ยังไม่ได้ล็อกอิน: ชวนลองใช้ชั้นหนังสือกับหน้าต้องซื้อด้วยบัญชีทดลอง */
async function GuestCta() {
  await connection();
  if (await getCurrentUser()) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-blue-100">
      <GuestButton className="rounded-lg bg-white px-4 py-2 font-semibold text-blue-900 hover:bg-blue-50" />
      <span>ดูชั้นหนังสือ เล่มที่ขาด และรายการต้องซื้อ ด้วยบัญชีทดลอง</span>
    </div>
  );
}

/** ประกาศลิขสิทธิ์ใหม่ 5 รายการล่าสุด (หน้าเต็มอยู่ที่ /announcements) */
async function LatestAnnouncements() {
  await connection();
  const latest = await getAnnouncements(5);
  if (latest.length === 0) return <p className="text-slate-400">ยังไม่มีประกาศลิขสิทธิ์ใหม่</p>;
  return <AnnouncementList editions={latest} today={todayInBangkok()} />;
}

async function Upcoming() {
  await connection();
  const today = todayInBangkok();
  const volumes = await getUpcomingVolumes(today, 60);
  if (volumes.length > 0) return <VolumeList volumes={volumes} today={today} />;

  // ยังไม่มีเล่มที่ประกาศวัน: แสดงเล่มที่เพิ่งออกแทน หน้าแรกจะได้ไม่ว่าง
  const recent = (await getRecentVolumes(today, 60)).slice(0, 5);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-slate-400">ยังไม่มีเล่มที่ประกาศวันวางขาย{recent.length > 0 && " ระหว่างนี้มีเล่มที่เพิ่งออก"}</p>
      {recent.length > 0 && <VolumeList volumes={recent} today={today} />}
    </div>
  );
}

function VolumeList({ volumes, today }: { volumes: UpcomingVolume[]; today: string }) {
  return (
    <ul className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-900">
      {volumes.map((v) => (
        <li key={v.id}>
          <Link href={`/series/${v.series.slug}`} className="flex items-center gap-4 p-3 transition-colors hover:bg-slate-800">
            <div className="flex w-24 shrink-0 flex-col items-center gap-1 text-center">
              <div className="text-lg font-bold text-blue-400">{thaiDate(v.release_date, false)}</div>
              {v.release_date && v.release_date < today ? (
                <span className="whitespace-nowrap rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">ออกแล้ว</span>
              ) : (
                <CountdownBadge date={v.release_date} today={today} />
              )}
            </div>
            <Cover series={v.series} format={v.format} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">
                {v.series.title_th} <span className="text-slate-400">เล่ม {v.number}</span>
              </div>
              <div className="text-xs text-slate-400"><PublisherName publisher={v.publisher} /></div>
            </div>
            <FormatBadge format={v.format} />
            <div className="hidden w-20 text-right text-sm text-slate-400 sm:block">{baht(v.price)}</div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function AllEditions() {
  await connection();
  const today = todayInBangkok();
  const [all, followed] = await Promise.all([searchEditions(), getCurrentUser().then(getFollowedForCards)]);
  const editions = realFirst(all);
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {editions.map((e) => (
        <EditionCard key={e.id} edition={e} today={today} followed={followed} />
      ))}
    </div>
  );
}
