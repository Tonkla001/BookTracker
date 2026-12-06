import Link from "next/link";
import { Suspense } from "react";
import { headers } from "next/headers";
import { connection } from "next/server";
import { createCalendarFeed, revokeCalendarFeed } from "@/app/actions";
import { CopyField } from "@/components/account";
import { SubmitButton } from "@/components/buttons";
import { ActionForm } from "@/components/toast";
import { getFeed } from "@/lib/account";
import type { CurrentUser } from "@/lib/auth";
import { CountdownBadge, Cover, FormatBadge, PublisherName, SampleBadge } from "@/components/ui";
import { isSamplePublisher } from "@/lib/sample-data";
import { getCurrentUser } from "@/lib/auth";
import { monthGrid, monthKey, monthRange, parseMonth, shiftMonth, thaiMonthName, type Month } from "@/lib/calendar";
import { getUpcomingVolumes, getVolumesBetween, hideSampleData, todayInBangkok } from "@/lib/data";
import { baht } from "@/lib/format";
import { getLibrary } from "@/lib/library";
import type { UpcomingVolume } from "@/lib/types";

const WEEKDAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

export default function CalendarPage(props: PageProps<"/calendar">) {
  return (
    <Suspense fallback={<div className="h-[32rem] skeleton rounded-2xl" />}>
      <Calendar searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Calendar({ searchParams }: { searchParams: PageProps<"/calendar">["searchParams"] }) {
  await connection();
  const { m, mine, real } = await searchParams;
  const hideSample = real === "1";
  const today = todayInBangkok();
  const month = parseMonth(typeof m === "string" ? m : undefined, today);
  const { from, to } = monthRange(month);

  const user = await getCurrentUser();
  const onlyMine = mine === "1" && user !== null;
  const library = onlyMine ? await getLibrary(user) : null;

  const keep = (v: UpcomingVolume) =>
    (!library || library.followed.has(v.edition_id)) && (!hideSample || !isSamplePublisher(v.publisher));
  const volumes = (await getVolumesBetween(from, to)).filter(keep);
  const hasSample = volumes.some((v) => isSamplePublisher(v.publisher));

  const byDate = new Map<string, UpcomingVolume[]>();
  for (const v of volumes) byDate.set(v.release_date!, [...(byDate.get(v.release_date!) ?? []), v]);
  const total = volumes.reduce((sum, v) => sum + (v.price ?? 0), 0);

  // แถบ "7 วันข้างหน้า" ดึงแยก เพราะอาจคาบเกี่ยวเดือนถัดไป
  const soon = (await getUpcomingVolumes(today, 7)).filter(keep);

  const href = (target: Month, mineFlag = onlyMine, realFlag = hideSample) =>
    `/calendar?m=${monthKey(target)}${mineFlag ? "&mine=1" : ""}${realFlag ? "&real=1" : ""}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">ปฏิทินวันวางขาย</h1>
        <div className="ml-auto flex items-center gap-1">
          <NavButton href={href(shiftMonth(month, -1))} label="← เดือนก่อน" />
          <NavButton href={href(parseMonth(undefined, today))} label="เดือนนี้" />
          <NavButton href={href(shiftMonth(month, 1))} label="เดือนถัดไป →" />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-semibold text-blue-400">{thaiMonthName(month)}</h2>
        <div className="flex rounded-lg border border-slate-800 bg-slate-900 p-0.5 text-sm">
          <Tab href={href(month, false)} active={!onlyMine} label="ทุกเรื่อง" />
          {user ? (
            <Tab href={href(month, true)} active={onlyMine} label="เฉพาะที่ติดตาม" />
          ) : (
            <Link href="/login" className="rounded-md px-3 py-1 text-slate-400 hover:text-slate-300" title="เข้าสู่ระบบเพื่อดูเฉพาะเรื่องที่ติดตาม">
              เฉพาะที่ติดตาม
            </Link>
          )}
        </div>
        <p className="text-sm text-slate-400">
          {volumes.length} เล่ม
          {volumes.length > 0 && <> · {onlyMine ? "งบที่ต้องเตรียม" : "รวม"} {baht(total)}</>}
        </p>
        {/* เว็บจริงซ่อนข้อมูลตัวอย่างไว้แล้วทั้งเว็บ ปุ่มนี้จึงมีเฉพาะโหมดทดลอง */}
        {!hideSampleData && (
          <Link
            href={href(month, onlyMine, !hideSample)}
            className="rounded-full border border-slate-700 px-3 py-1 text-sm text-slate-400 hover:border-amber-400/50 hover:text-slate-100"
          >
            {hideSample ? "✓ ซ่อนข้อมูลตัวอย่างอยู่" : "ซ่อนข้อมูลตัวอย่าง"}
          </Link>
        )}
        {hasSample && (
          <p className="w-full text-xs text-slate-400">
            <span className="text-amber-300">*</span> = ข้อมูลตัวอย่าง สำนักพิมพ์ วันที่ และราคาเป็นข้อมูลสมมติ ไว้โชว์การทำงานของเว็บ
          </p>
        )}
      </div>

      {soon.length > 0 && (
        <section className="rounded-2xl border border-blue-500/30 bg-gradient-to-r from-blue-600/15 to-transparent p-4">
          <h2 className="mb-3 text-sm font-semibold text-blue-300">ออกใน 7 วันข้างหน้า</h2>
          <ul className="flex gap-3 overflow-x-auto pb-1">
            {soon.map((v) => (
              <li key={v.id} className="shrink-0">
                <Link
                  href={`/series/${v.series.slug}`}
                  className="flex w-64 items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 p-2.5 transition hover:border-blue-500/50"
                >
                  <Cover series={v.series} format={v.format} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {v.series.title_th} <span className="text-slate-400">เล่ม {v.number}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <CountdownBadge date={v.release_date} today={today} />
                      {isSamplePublisher(v.publisher) && <SampleBadge />}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* จอใหญ่: ตารางปฏิทิน */}
      <div className="hidden overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 md:block">
        <div className="grid grid-cols-7 border-b border-slate-800 bg-slate-800/50 text-center text-xs font-medium text-slate-400">
          {WEEKDAYS.map((d) => (
            <div key={d} className="py-2">
              {d}
            </div>
          ))}
        </div>
        {monthGrid(month).map((week, i) => (
          <div
            key={i}
            className={`grid grid-cols-7 border-b border-slate-800 last:border-b-0 ${week.includes(today) ? "bg-blue-500/[0.06]" : ""}`}
          >
            {week.map((date, j) => (
              <DayCell key={j} date={date} today={today} volumes={date ? (byDate.get(date) ?? []) : []} />
            ))}
          </div>
        ))}
      </div>

      {/* จอเล็ก: รายการเรียงตามวัน */}
      <div className="md:hidden">
        {byDate.size === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">เดือนนี้ยังไม่มีเล่มที่ประกาศวันวางขาย</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {[...byDate].map(([date, list]) => (
              <li key={date} className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                <div className={`mb-2 flex items-center gap-2 text-sm font-semibold ${date === today ? "text-blue-400" : "text-slate-400"}`}>
                  {new Date(`${date}T00:00:00Z`).toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}
                  <CountdownBadge date={date} today={today} />
                </div>
                <ul className="flex flex-col gap-2">
                  {list.map((v) => (
                    <li key={v.id}>
                      <Link href={`/series/${v.series.slug}`} className="flex items-center gap-3">
                        <Cover series={v.series} format={v.format} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">
                            {v.series.title_th} <span className="text-slate-400">เล่ม {v.number}</span>
                          </div>
                          <div className="text-xs text-slate-400"><PublisherName publisher={v.publisher} /></div>
                        </div>
                        <FormatBadge format={v.format} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </div>

      <CalendarSync user={user} />
    </div>
  );
}

/** เอาวันวางขายของเรื่องที่ติดตามไปไว้ในแอปปฏิทินของผู้ใช้: ดาวน์โหลดครั้งเดียว หรือสมัครรับลิงก์ที่อัปเดตเอง */
async function CalendarSync({ user }: { user: CurrentUser | null }) {
  const box = "scroll-mt-20 rounded-2xl border border-slate-800 bg-slate-900 p-5";
  if (!user) {
    return (
      <section id="sync" className={box}>
        <h2 className="font-semibold">เพิ่มวันวางขายลงปฏิทินของคุณ</h2>
        <p className="mt-1 text-sm text-slate-400">
          <Link href="/login" className="text-blue-400 hover:underline">
            เข้าสู่ระบบ
          </Link>{" "}
          แล้วติดตามเรื่องที่ชอบ จะเอาวันวางขายไปไว้ใน Google Calendar หรือปฏิทินในมือถือได้
        </p>
      </section>
    );
  }

  const feed = await getFeed(user);
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const feedUrl = feed.status === "ready" ? `${proto}://${host}/calendar/feed/${feed.token}.ics` : null;

  return (
    <section id="sync" className={box}>
      <h2 className="font-semibold">เพิ่มวันวางขายลงปฏิทินของคุณ</h2>
      <p className="mt-1 text-sm text-slate-400">เฉพาะเรื่องที่ติดตาม (เล่มที่ออกในช่วง 2 เดือนที่ผ่านมาและเล่มที่กำลังจะออก) เป็นกิจกรรมทั้งวัน</p>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-xl bg-slate-800/40 p-4">
          <h3 className="text-sm font-semibold">สมัครรับ (อัปเดตเอง)</h3>
          {feed.status === "demo" && <p className="text-sm text-slate-400">ใช้ได้เมื่อตั้งค่า Supabase แล้ว (โหมดทดลองใช้ได้แค่ดาวน์โหลด)</p>}
          {feed.status === "setup" && <p className="text-sm text-slate-400">ยังไม่พร้อมใช้งาน ผู้ดูแลต้องรัน supabase/migrations/0003_account.sql ก่อน</p>}
          {feed.status === "none" && (
            <>
              <p className="text-sm text-slate-400">ได้ลิงก์ส่วนตัวไปวางในแอปปฏิทิน เล่มใหม่หรือวันที่เลื่อนจะอัปเดตตามเอง</p>
              <ActionForm action={createCalendarFeed} message="สร้างลิงก์ปฏิทินแล้ว">
                <SubmitButton className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700">
                  สร้างลิงก์ปฏิทิน
                </SubmitButton>
              </ActionForm>
            </>
          )}
          {feedUrl && (
            <>
              <CopyField value={feedUrl} label="ลิงก์ปฏิทินส่วนตัว" />
              <div className="flex flex-wrap gap-2 text-sm">
                <a
                  href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(feedUrl.replace(/^https?:/, "webcal:"))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-slate-700 px-3 py-1.5 hover:bg-slate-800"
                >
                  เพิ่มใน Google Calendar
                </a>
                <a href={feedUrl.replace(/^https?:/, "webcal:")} className="rounded-lg border border-slate-700 px-3 py-1.5 hover:bg-slate-800">
                  เปิดในแอปปฏิทิน
                </a>
              </div>
              <p className="text-xs text-slate-400">
                ใครได้ลิงก์นี้ไปจะเห็นวันวางขายของเรื่องที่คุณติดตาม (ไม่เห็นอีเมล) ถ้าเผลอแชร์ไป กดสร้างใหม่แล้วลิงก์เก่าจะใช้ไม่ได้ทันที
              </p>
              <div className="flex gap-3 text-xs">
                <ActionForm action={createCalendarFeed} message="สร้างลิงก์ใหม่แล้ว ลิงก์เก่าใช้ไม่ได้อีก" tone="info">
                  <SubmitButton className="text-slate-400 underline hover:text-slate-200">สร้างลิงก์ใหม่</SubmitButton>
                </ActionForm>
                <ActionForm action={revokeCalendarFeed} message="ยกเลิกลิงก์ปฏิทินแล้ว" tone="info">
                  <SubmitButton className="text-slate-400 underline hover:text-red-300">ยกเลิกลิงก์</SubmitButton>
                </ActionForm>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col gap-2 rounded-xl bg-slate-800/40 p-4">
          <h3 className="text-sm font-semibold">ดาวน์โหลดไฟล์ .ics</h3>
          <p className="text-sm text-slate-400">นำเข้าครั้งเดียว ถ้ามีเล่มใหม่ต้องดาวน์โหลดใหม่เอง</p>
          <a
            href="/calendar/ics"
            download
            className="self-start rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800"
          >
            ดาวน์โหลด nextvol.ics
          </a>
        </div>
      </div>
    </section>
  );
}

function DayCell({ date, today, volumes }: { date: string | null; today: string; volumes: UpcomingVolume[] }) {
  if (!date) return <div className="min-h-28 border-r border-slate-800 bg-slate-950/40 last:border-r-0" />;
  const isToday = date === today;
  const isPast = date < today;
  return (
    <div
      className={`min-h-28 border-r border-slate-800 p-1.5 last:border-r-0 ${isPast ? "bg-slate-950/40" : ""} ${
        isToday ? "relative z-[1] ring-2 ring-inset ring-blue-500/70" : ""
      }`}
    >
      <div className="mb-1 flex items-center gap-1.5">
        <div
          className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
            isToday ? "bg-blue-600 font-bold text-white shadow-[0_0_10px_rgb(59_130_246/0.7)]" : isPast ? "text-slate-400" : "text-slate-300"
          }`}
        >
          {Number(date.slice(8))}
        </div>
        {isToday && <span className="text-[11px] font-semibold text-blue-400">วันนี้</span>}
      </div>
      <ul className="flex flex-col gap-1">
        {volumes.map((v) => (
          <li key={v.id}>
            <Link
              href={`/series/${v.series.slug}`}
              title={`${v.series.title_th} เล่ม ${v.number} · ${v.publisher.name}${isSamplePublisher(v.publisher) ? " · ข้อมูลสมมติ" : ""}`}
              className={`block truncate rounded px-1.5 py-0.5 text-xs font-medium hover:opacity-80 ${
                v.format === "manga" ? "bg-sky-500/15 text-sky-300" : "bg-violet-500/15 text-violet-300"
              } ${isPast ? "opacity-60" : ""}`}
            >
              {v.series.title_th} #{v.number}
              {isSamplePublisher(v.publisher) && <span className="text-amber-300"> *</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function NavButton({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm hover:bg-slate-800">
      {label}
    </Link>
  );
}

function Tab({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link href={href} className={`rounded-md px-3 py-1 ${active ? "bg-blue-600 text-white" : "text-slate-400 hover:text-slate-100"}`}>
      {label}
    </Link>
  );
}
