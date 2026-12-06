import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { markAllReleasedOwned, toggleFollow } from "@/app/actions";
import { SubmitButton } from "@/components/buttons";
import { CompletionWatcher, OwnedToggle } from "@/components/fx";
import { ActionForm } from "@/components/toast";
import { accentColor, Cover, FormatBadge, SampleBadge, StalledBadge, VolumeSpines } from "@/components/ui";
import { isSamplePublisher, publisherLabel } from "@/lib/sample-data";
import { getCurrentUser } from "@/lib/auth";
import { getLibrary, type Library } from "@/lib/library";
import { getVolumeOwnerCounts, isAdmin } from "@/lib/submissions";
import {
  EditionAniListControl,
  EditionAnnouncementControl,
  EditionDeleteControl,
  VolumeAdminControls,
} from "@/components/volume-admin";
import { getSeriesBySlug, todayInBangkok } from "@/lib/data";
import { baht, formatLabel, statusLabel, thaiDate } from "@/lib/format";
import { checkStalled } from "@/lib/stalled";
import type { EditionDetail } from "@/lib/types";

export default function SeriesPage(props: PageProps<"/series/[slug]">) {
  return (
    <Suspense fallback={<div className="h-96 skeleton rounded-2xl" />}>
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
  const accent = accentColor(series);
  // แอดมินเห็นปุ่มแก้ไข/ลบในแต่ละเล่ม พร้อมจำนวนผู้ใช้ที่มีเล่มนั้น (เตือนก่อนลบ)
  const ownerCounts = (await isAdmin(user)) ? await Promise.all(editions.map((e) => getVolumeOwnerCounts(e.id))) : null;

  return (
    <div className="flex flex-col gap-8">
      {/* ฉากหลังเต็มความกว้างจอ: ภาพปกขยายเบลอ + แสงสีปก แล้วไล่เข้มลงไปกลืนกับพื้นหลัง */}
      <section className="relative isolate -mt-8 pb-6 pt-10 sm:pt-14">
        <div aria-hidden="true" className="absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 overflow-hidden">
          {series.cover_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={series.cover_url} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-40 blur-3xl saturate-150" />
          )}
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(ellipse at 30% 0%, color-mix(in srgb, ${accent} 35%, transparent), transparent 60%), linear-gradient(to bottom, rgb(0 0 0 / 0.2), rgb(0 0 0 / 0.65) 60%, #000)`,
            }}
          />
        </div>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end">
          <div
            className="w-40 shrink-0 rounded-lg transition-transform duration-500 [transform:perspective(900px)_rotateY(0deg)] hover:[transform:perspective(900px)_rotateY(-12deg)_rotateX(4deg)]"
            style={{ boxShadow: `0 24px 60px -18px ${accent}` }}
          >
            <Cover series={series} size="lg" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-3xl font-black tracking-tight drop-shadow sm:text-4xl">{series.title_th}</h1>
            {series.title_en && <p className="text-slate-300">{series.title_en}</p>}
            {series.title_jp && <p className="text-slate-400">{series.title_jp}</p>}
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {series.author && <Chip>ผู้แต่ง {series.author}</Chip>}
              {series.jp_volumes && <Chip>ต้นฉบับญี่ปุ่น {series.jp_volumes} เล่ม</Chip>}
              <Chip>{editions.length > 1 ? `ฉบับไทย ${editions.length} ฉบับ` : (editions[0] ? publisherLabel(editions[0].publisher) : "")}</Chip>
              {series.anilist_url && (
                <a
                  href={series.anilist_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-sky-500/15 px-3 py-1 text-sky-300 ring-1 ring-sky-400/30 transition hover:bg-sky-500/25"
                >
                  AniList ↗
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {editions.map((e, i) => (
        <EditionSection
          key={e.id}
          edition={e}
          today={today}
          jpVolumes={e.series.jp_volumes ?? null}
          library={library}
          accent={accent}
          owners={ownerCounts?.[i] ?? null}
        />
      ))}
    </div>
  );
}

function EditionSection({
  edition,
  today,
  jpVolumes,
  library,
  accent,
  owners,
}: {
  edition: EditionDetail;
  accent: string;
  today: string;
  jpVolumes: number | null;
  /** null = ยังไม่ได้ล็อกอิน */
  library: Library | null;
  /** null = ไม่ใช่แอดมิน (ไม่แสดงปุ่มแก้ไข/ลบ) */
  owners: Map<number, number> | null;
}) {
  const following = library?.followed.has(edition.id) ?? false;
  const ownedCount = library ? edition.volumes.filter((v) => library.owned.has(v.id)).length : 0;
  const releasedVolumes = edition.volumes.filter((v) => v.release_date && v.release_date <= today);
  const released = releasedVolumes.length;
  // เลขเล่มล่าสุดที่ไทยออก (รายการอาจไม่ได้เริ่มที่เล่ม 1 ถ้ายังกรอกข้อมูลเล่มเก่าไม่ครบ)
  const latest = releasedVolumes.at(-1)?.number ?? 0;
  const stalled = checkStalled(edition.volumes, edition.status, new Date(`${today}T00:00:00Z`));
  const progress = jpVolumes ? Math.min(100, Math.round((latest / jpVolumes) * 100)) : null;
  const ownedReleased = library ? releasedVolumes.filter((v) => library.owned.has(v.id)).length : 0;
  const ownedPercent = released ? Math.round((ownedReleased / released) * 100) : 0;

  return (
    <section className="reveal relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur">
      {/* เส้นสีปกบาง ๆ ด้านบนการ์ด */}
      <div className="absolute inset-x-0 top-0 h-0.5" style={{ background: `linear-gradient(90deg, ${accent}, transparent 70%)` }} />
      {library && <CompletionWatcher
          editionId={edition.id}
          complete={released > 0 && ownedReleased === released}
          color={accent}
          title={edition.series.title_th}
        />}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <FormatBadge format={edition.format} />
        <h2 className="text-lg font-bold">{publisherLabel(edition.publisher)}</h2>
        {isSamplePublisher(edition.publisher) && <SampleBadge long />}
        <span className="text-sm text-slate-400">· {statusLabel[edition.status]}</span>
        <StalledBadge edition={edition} today={today} />
        {/* มือถือ: ปุ่มลงมาเป็นแถวเต็มความกว้าง ปุ่มหลักยืดเท่ากัน และใช้ข้อความสั้นลงไม่ให้ตัดบรรทัด */}
        {/* ปุ่มแอดมินแยกแถวบนมือถือ ไม่ให้แถวปุ่มหลัก (ห้ามตัดบรรทัด) ล้นจนปุ่มติดตามถูกตัด */}
        {owners && (
          <div className="flex w-full items-center gap-1 whitespace-nowrap sm:ml-auto sm:w-auto">
            <EditionAnnouncementControl
              editionId={edition.id}
              announcedOn={edition.announced_on ?? null}
              announcementUrl={edition.announcement_url ?? null}
              label={`${edition.series.title_th} (${formatLabel[edition.format]})`}
            />
            <EditionAniListControl
              editionId={edition.id}
              anilistId={edition.anilist_id ?? null}
              label={`${edition.series.title_th} (${formatLabel[edition.format]})`}
            />
            <EditionDeleteControl
              editionId={edition.id}
              label={`${edition.series.title_th} (${formatLabel[edition.format]})`}
              volumes={edition.volumes.length}
              owned={[...owners.values()].reduce((a, b) => a + b, 0)}
            />
          </div>
        )}
        <div className={`flex w-full items-center gap-2 whitespace-nowrap sm:w-auto ${owners ? "" : "sm:ml-auto"}`}>
          <Link
            href={`/submit?edition=${edition.id}`}
            className="rounded-lg px-2 py-1.5 text-sm text-slate-400 hover:bg-slate-800 hover:text-slate-100 sm:px-3"
            title="สำนักพิมพ์ประกาศเล่มใหม่หรือเลื่อนวัน? แจ้งได้ที่นี่"
          >
            แจ้งข้อมูล<span className="hidden sm:inline">เล่ม</span>
          </Link>
          {library ? (
            <>
              {ownedReleased < released && (
                <ActionForm
                  action={markAllReleasedOwned}
                  message={`ย้าย ${released - ownedReleased} เล่มเข้าชั้นหนังสือแล้ว`}
                  className="flex-1 sm:flex-none"
                >
                  <input type="hidden" name="editionId" value={edition.id} />
                  <SubmitButton className="w-full rounded-lg border border-slate-700 px-3 py-1.5 text-sm hover:bg-slate-800">
                    มีครบ<span className="hidden sm:inline">ทุกเล่มที่ออก</span>แล้ว
                  </SubmitButton>
                </ActionForm>
              )}
              <ActionForm
                action={toggleFollow}
                message={following ? "เลิกติดตามแล้ว" : "ติดตามแล้ว ดูได้ที่หน้าชั้นหนังสือ"}
                tone={following ? "info" : "success"}
                className="flex-1 sm:flex-none"
              >
                <input type="hidden" name="editionId" value={edition.id} />
                <input type="hidden" name="on" value={following ? "0" : "1"} />
                <SubmitButton
                  className={`w-full rounded-lg px-3 py-1.5 text-sm font-medium ${
                    following ? "bg-blue-500/15 text-blue-300 hover:bg-blue-500/25" : "bg-blue-600 text-white hover:bg-blue-700"
                  }`}
                >
                  {following ? "✓ กำลังติดตาม" : "+ ติดตาม"}
                </SubmitButton>
              </ActionForm>
            </>
          ) : (
            <Link
              href="/login"
              className="flex-1 rounded-lg bg-blue-600 px-3 py-1.5 text-center text-sm font-medium text-white hover:bg-blue-700 sm:flex-none"
            >
              + ติดตาม
            </Link>
          )}
        </div>
      </div>

      {edition.announced_on && edition.announcement_url && (
        <p className="-mt-2 mb-4 text-sm text-slate-400">
          สำนักพิมพ์ประกาศเมื่อ {thaiDate(edition.announced_on)} ·{" "}
          <a
            href={edition.announcement_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-400 underline-offset-2 hover:underline"
          >
            ดูประกาศ ↗
          </a>
        </p>
      )}

      <div className="mb-4 grid grid-cols-3 gap-2 text-sm sm:gap-3">
        <Stat
          label="ไทยออกถึง"
          value={latest ? `เล่ม ${latest}` : "ยังไม่ออก"}
          sub={latest && library ? `คุณมี ${ownedCount} เล่ม` : undefined}
        />
        <Stat label="ออกเฉลี่ยทุก" value={stalled.averageGapDays ? `${stalled.averageGapDays} วัน` : "-"} />
        <Stat
          label="เล่มถัดไปน่าจะออก"
          value={edition.status === "ongoing" && stalled.expectedNext ? thaiDate(stalled.expectedNext) : "-"}
        />
      </div>

      <div className="mb-5 flex flex-col gap-3">
        {progress !== null && (
          <Bar label="ไทยตามต้นฉบับญี่ปุ่น" detail={`${latest}/${jpVolumes} เล่ม (${progress}%)`} percent={progress} color={accent} />
        )}
        {library && released > 0 && (
          <Bar
            label="ของฉัน"
            detail={ownedReleased === released ? "ครบทุกเล่มที่ออกแล้ว 🎉" : `${ownedReleased}/${released} เล่ม (${ownedPercent}%)`}
            percent={ownedPercent}
            color="#34d399"
          />
        )}
        {edition.volumes.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <VolumeSpines volumes={edition.volumes} today={today} owned={library?.owned ?? null} accent={accent} />
            <p className="text-[11px] text-slate-400">
              {library ? "แท่งเขียว = มีแล้ว · เทา = ยังไม่มี · เส้นประ = ยังไม่ออก" : "หนึ่งแท่งต่อหนึ่งเล่ม · เส้นประ = ยังไม่ออก"}
            </p>
          </div>
        )}
      </div>

      <table className="w-full text-sm">
        <thead className="text-left text-slate-400">
          <tr className="border-b border-slate-800">
            <th className="whitespace-nowrap py-2 pr-4 font-normal">เล่ม</th>
            <th className="py-2 font-normal">วันวางขาย</th>
            <th className="py-2 text-right font-normal">ราคา</th>
            {library && <th className="w-24 py-2 text-right font-normal">ของฉัน</th>}
            {owners && <th className="w-24 py-2 text-right font-normal">แอดมิน</th>}
          </tr>
        </thead>
        <tbody>
          {edition.volumes.map((v) => {
            const upcoming = !v.release_date || v.release_date > today;
            return (
              <tr key={v.id} className={`border-b border-slate-800/60 transition-colors hover:bg-white/[0.03] ${upcoming ? "text-blue-400" : ""}`}>
                <td className="whitespace-nowrap py-2 pr-4">เล่ม {v.number}</td>
                <td className="py-2">
                  {thaiDate(v.release_date)}
                  {upcoming && <span className="ml-2 inline-block whitespace-nowrap rounded bg-blue-500/15 px-1.5 text-xs">เร็ว ๆ นี้</span>}
                  {v.source_url && (
                    <a
                      href={v.source_url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="ml-2 text-xs text-slate-400 hover:text-sky-400"
                      title="ดูประกาศของสำนักพิมพ์"
                    >
                      ที่มา ↗
                    </a>
                  )}
                </td>
                <td className="whitespace-nowrap py-2 pl-2 text-right">{baht(v.price)}</td>
                {library && (
                  <td className="py-2 text-right">
                    {!upcoming && <OwnedToggle volumeId={v.id} owned={library.owned.has(v.id)} />}
                  </td>
                )}
                {owners && (
                  <td className="whitespace-nowrap py-2 pl-2 text-right">
                    <VolumeAdminControls volume={v} title={edition.series.title_th} owners={owners.get(v.id) ?? 0} />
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

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg bg-slate-800/50 p-2.5 sm:p-3">
      <div className="text-[11px] leading-snug text-slate-400 sm:text-xs">{label}</div>
      <div className="font-semibold leading-snug">{value}</div>
      {sub && <div className="text-[11px] text-slate-400 sm:text-xs">{sub}</div>}
    </div>
  );
}

function Bar({ label, detail, percent, color }: { label: string; detail: string; percent: number; color: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-slate-400">
        <span>{label}</span>
        <span>{detail}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-2 origin-left animate-grow-x rounded-full"
          style={{ width: `${percent}%`, background: `linear-gradient(90deg, color-mix(in srgb, ${color} 60%, transparent), ${color})` }}
        />
      </div>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-white/5 px-3 py-1 text-slate-200 ring-1 ring-white/10 backdrop-blur">{children}</span>;
}
