import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { VolumeSubmitForm, type EditionOption } from "@/components/forms";
import { SubmissionStatusBadge } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { searchEditions } from "@/lib/data";
import { baht, formatLabel, thaiDate } from "@/lib/format";
import { getMySubmissions } from "@/lib/submissions";
import { isDemoMode } from "@/lib/supabase";

export const metadata: Metadata = { title: "แจ้งข้อมูลเล่ม – NextVol" };

export default function SubmitPage(props: PageProps<"/submit">) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">แจ้งข้อมูลเล่ม</h1>
        <p className="mt-1 text-sm text-slate-400">
          เห็นสำนักพิมพ์ประกาศเล่มใหม่ หรือเลื่อนวันวางขาย? ส่งมาได้เลย แนบลิงก์ประกาศต้นทางด้วย
          แอดมินจะตรวจก่อนขึ้นเว็บ
        </p>
      </div>
      <Suspense fallback={<div className="h-96 skeleton rounded-2xl" />}>
        <SubmitBody searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function SubmitBody({ searchParams }: { searchParams: PageProps<"/submit">["searchParams"] }) {
  await connection();
  const { edition } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(typeof edition === "string" ? `/submit?edition=${edition}` : "/submit")}`);

  if (isDemoMode) {
    return (
      <p className="rounded-lg bg-amber-500/10 p-4 text-sm text-amber-300">
        โหมดทดลองยังส่งข้อมูลไม่ได้ ต้องเชื่อมต่อ Supabase ก่อน (ดูวิธีใน README)
      </p>
    );
  }

  if (user.guest) {
    return (
      <p className="rounded-lg bg-amber-500/10 p-4 text-sm text-amber-300">
        บัญชีทดลองส่งข้อมูลไม่ได้ (กันสแปม) กรุณาออกจากระบบ แล้วเข้าสู่ระบบด้วยอีเมลก่อนส่งข้อมูล
      </p>
    );
  }

  const [editions, mine] = await Promise.all([searchEditions(""), getMySubmissions(user)]);
  const options: EditionOption[] = editions
    .map((e) => ({
      id: e.id,
      label: `${e.series.title_th} · ${formatLabel[e.format]} · ${e.publisher.name}`,
      nextNumber: (e.volumes.at(-1)?.number ?? 0) + 1,
      volumes: e.volumes.map((x) => ({ number: x.number, release_date: x.release_date, price: x.price ?? null })),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "th"));

  return (
    <>
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <VolumeSubmitForm editions={options} defaultEditionId={Number(edition) || undefined} />
      </section>

      {mine.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">ข้อมูลที่ฉันส่ง</h2>
          <ul className="flex flex-col gap-2">
            {mine.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-slate-800 bg-slate-900 p-3 text-sm">
                <SubmissionStatusBadge status={s.status} />
                <span className="font-medium">
                  {s.edition.series.title_th} เล่ม {s.volume_number}
                </span>
                <span className="text-slate-400">
                  {thaiDate(s.release_date)} · {baht(s.price)}
                </span>
                {s.review_note && <span className="w-full text-slate-400">แอดมิน: {s.review_note}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
