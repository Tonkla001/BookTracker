import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { reviewSubmission } from "@/app/submission-actions";
import { BulkCheckbox, BulkReviewBar } from "@/components/admin-bulk";
import { SubmitButton } from "@/components/buttons";
import { AddEditionForm, VolumeBatchForm, type BatchEditionOption } from "@/components/forms";
import { FormatBadge, SubmissionStatusBadge } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { searchEditions } from "@/lib/data";
import { baht, formatLabel, thaiDate } from "@/lib/format";
import {
  getCatalogOptions,
  getPendingSubmissions,
  getRecentlyReviewed,
  isAdmin,
  type Submission,
} from "@/lib/submissions";

// ไม่ตั้งชื่อแท็บเป็น "แอดมิน" เพราะคนที่ไม่ใช่แอดมินจะเห็นหน้า 404 พร้อมชื่อแท็บนี้
export const metadata: Metadata = { robots: { index: false } };

export default function AdminPage(props: PageProps<"/admin">) {
  return (
    <Suspense fallback={<div className="h-96 skeleton rounded-2xl" />}>
      <Admin searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Admin({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  await connection();
  // ไม่ใช่แอดมิน = แสดงหน้า 404 เหมือนไม่มีหน้านี้ (ไม่บอกว่ามีหน้าแอดมินอยู่)
  if (!(await isAdmin(await getCurrentUser()))) notFound();

  const [pending, reviewed, catalog, editions] = await Promise.all([
    getPendingSubmissions(),
    getRecentlyReviewed(),
    getCatalogOptions(),
    searchEditions(""),
  ]);
  const { edition } = await searchParams;
  const batchOptions: BatchEditionOption[] = editions
    .map((e) => ({
      id: e.id,
      label: `${e.series.title_th} · ${formatLabel[e.format]} · ${e.publisher.name}`,
      volumes: e.volumes.map((v) => ({ number: v.number, release_date: v.release_date, price: v.price ?? null })),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "th"));

  return (
    <div className="flex flex-col gap-10">
      <section>
        <h1 className="text-2xl font-bold">รอตรวจ ({pending.length})</h1>
        <p className="mt-1 text-sm text-slate-400">
          เปิดลิงก์ประกาศต้นทางเทียบก่อนกดอนุมัติ อนุมัติแล้วข้อมูลขึ้นเว็บทันที
        </p>
        {pending.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
            ไม่มีคำขอที่รอตรวจ
          </p>
        ) : (
          <>
            {pending.length > 1 && <BulkReviewBar total={pending.length} />}
            <ul className="mt-4 flex flex-col gap-3">
              {pending.map((s) => (
                <PendingCard key={s.id} s={s} selectable={pending.length > 1} />
              ))}
            </ul>
          </>
        )}
      </section>

      <section id="batch">
        <h2 className="mb-1 text-lg font-semibold">ใส่ข้อมูลหลายเล่ม</h2>
        <p className="mb-4 text-sm text-slate-400">
          บันทึกขึ้นเว็บทันทีโดยไม่ต้องผ่านขั้นอนุมัติ ตรวจกับประกาศของสำนักพิมพ์ให้ครบก่อนกดบันทึก
        </p>
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <VolumeBatchForm editions={batchOptions} defaultEditionId={Number(edition) || undefined} />
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-2">
        <div>
          <h2 className="mb-1 text-lg font-semibold">เพิ่มฉบับแปลไทย</h2>
          <p className="mb-4 text-sm text-slate-400">
            เรื่องที่ยังไม่มีในเว็บ เพิ่มที่นี่ก่อน แล้วค่อยใส่ข้อมูลเล่มในช่อง{" "}
            <a href="#batch" className="text-blue-400 hover:underline">
              ใส่ข้อมูลหลายเล่ม
            </a>
          </p>
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <AddEditionForm series={catalog.series} publishers={catalog.publishers} />
          </div>
        </div>

        <div>
          <h2 className="mb-4 text-lg font-semibold">ตรวจไปล่าสุด</h2>
          {reviewed.length === 0 ? (
            <p className="text-sm text-slate-400">ยังไม่มี</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {reviewed.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 p-3">
                  <SubmissionStatusBadge status={s.status} />
                  <Link href={`/series/${s.edition.series.slug}`} className="hover:text-blue-400">
                    {s.edition.series.title_th} เล่ม {s.volume_number}
                  </Link>
                  <span className="text-slate-400">{thaiDate(s.release_date)}</span>
                  {s.review_note && <span className="w-full text-slate-400">{s.review_note}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

function PendingCard({ s, selectable }: { s: Submission; selectable: boolean }) {
  const isNew = !s.current;
  return (
    <li className="rounded-xl border border-slate-800 bg-slate-900 p-4 has-[:checked]:border-blue-500/60">
      <div className="flex flex-wrap items-center gap-2">
        {selectable && <BulkCheckbox id={s.id} label={`${s.edition.series.title_th} เล่ม ${s.volume_number}`} />}
        <FormatBadge format={s.edition.format} />
        <Link href={`/series/${s.edition.series.slug}`} className="font-semibold hover:text-blue-400">
          {s.edition.series.title_th} เล่ม {s.volume_number}
        </Link>
        <span className="text-sm text-slate-400">· {s.edition.publisher.name}</span>
        <span className={`rounded px-2 py-0.5 text-xs ${isNew ? "bg-blue-500/15 text-blue-300" : "bg-violet-500/15 text-violet-300"}`}>
          {isNew ? "เล่มใหม่" : "แก้ข้อมูลเล่มเดิม"}
        </span>
        <span className="ml-auto text-xs text-slate-400">
          ส่งเมื่อ {new Date(s.created_at).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" })}
        </span>
      </div>

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        {/* ช่องที่ผู้ส่งเว้นว่าง จะคงค่าเดิมไว้ตอนอนุมัติ (coalesce ใน approve_submission) */}
        <Change label="วันวางขาย" before={s.current ? thaiDate(s.current.release_date) : null} after={thaiDate(s.release_date ?? s.current?.release_date ?? null)} />
        <Change label="ราคา" before={s.current ? baht(s.current.price) : null} after={baht(s.price ?? s.current?.price)} />
      </dl>

      <a
        href={s.source_url}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="mt-3 block truncate text-sm text-sky-400 hover:underline"
      >
        เปิดประกาศต้นทาง ↗ {s.source_url}
      </a>
      {s.note && <p className="mt-2 rounded-lg bg-slate-800/50 p-2 text-sm text-slate-300">หมายเหตุ: {s.note}</p>}

      <form action={reviewSubmission} className="mt-3 flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={s.id} />
        <input
          name="note"
          placeholder="ข้อความถึงผู้ส่ง (ถ้ามี)"
          maxLength={500}
          className="min-w-48 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm outline-none focus:border-blue-500"
        />
        <SubmitButton name="decision" value="approve" className="rounded-lg bg-emerald-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-800">
          อนุมัติ
        </SubmitButton>
        <SubmitButton name="decision" value="reject" className="rounded-lg border border-slate-700 px-4 py-1.5 text-sm hover:bg-slate-800">
          ไม่อนุมัติ
        </SubmitButton>
      </form>
    </li>
  );
}

function Change({ label, before, after }: { label: string; before: string | null; after: string }) {
  const changed = before !== null && before !== after;
  return (
    <div className="rounded-lg bg-slate-800/50 p-2">
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd>
        {changed && <span className="mr-2 text-slate-400 line-through">{before}</span>}
        <span className={changed ? "font-semibold text-amber-300" : ""}>{after}</span>
      </dd>
    </div>
  );
}
