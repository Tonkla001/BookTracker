import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { demoLogin } from "@/app/actions";
import { SubmitButton } from "@/components/buttons";
import { GuestButton } from "@/components/GuestButton";
import { LoginForm } from "@/components/LoginForm";
import { LoginSync } from "@/components/LoginSync";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/supabase";
import { safeNextPath } from "@/lib/validate";

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6 rounded-2xl border border-slate-800 bg-slate-900 p-8">
      <div>
        <h1 className="text-2xl font-bold">เข้าสู่ระบบ</h1>
        <p className="mt-1 text-sm text-slate-400">เพื่อติดตามเรื่อง จดว่ามีเล่มไหนแล้ว และดูรายการต้องซื้อ</p>
      </div>
      <Suspense>
        <LoginBody searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function LoginBody({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { error, guest, next: nextParam } = await searchParams;
  const next = safeNextPath(nextParam);
  if (await getCurrentUser()) redirect(next ?? "/shelf");

  return (
    <>
      <LoginSync next={next} />
      {next && (
        <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-300">
          หน้านี้ต้องเข้าสู่ระบบก่อน (หรือการเข้าสู่ระบบครั้งก่อนหมดอายุแล้ว) เข้าสู่ระบบแล้วจะพากลับไปหน้าเดิมให้
        </p>
      )}
      {error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-300">ลิงก์หมดอายุหรือใช้ไปแล้ว ลองขอลิงก์ใหม่อีกครั้ง</p>}
      {guest && (
        <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-300">
          ตอนนี้เปิดบัญชีทดลองไม่ได้ ลองใหม่อีกครั้งในภายหลัง หรือเข้าสู่ระบบด้วยอีเมลแทน
        </p>
      )}

      <div className="flex flex-col gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 p-4">
        <p className="text-sm text-slate-300">
          อยากลองก่อน? เข้าใช้ด้วยบัญชีทดลองที่ใส่เรื่องตัวอย่างไว้ให้ 3 เรื่อง ไม่ต้องกรอกอีเมล
        </p>
        <GuestButton className="w-full rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-700" />
        <p className="text-xs text-slate-400">ออกจากระบบแล้วข้อมูลของบัญชีทดลองจะหายไป</p>
      </div>

      <div className="flex items-center gap-3 text-xs text-slate-400">
        <span className="h-px flex-1 bg-slate-800" />
        หรือเข้าสู่ระบบเพื่อเก็บข้อมูลไว้ถาวร
        <span className="h-px flex-1 bg-slate-800" />
      </div>

      {isDemoMode ? (
        <form action={demoLogin} className="flex flex-col gap-3">
          <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-300">
            ยังไม่ได้ตั้งค่า Supabase จึงใช้การล็อกอินแบบทดลอง ข้อมูลจะเก็บไว้ในเบราว์เซอร์นี้เท่านั้น
          </p>
          <SubmitButton className="rounded-lg border border-slate-700 px-5 py-2.5 font-medium hover:bg-slate-800">
            เข้าสู่ระบบแบบทดลอง (ชั้นหนังสือว่าง)
          </SubmitButton>
        </form>
      ) : (
        <LoginForm />
      )}

      <p className="text-center text-xs text-slate-400">
        เราเก็บแค่อีเมลกับรายการหนังสือของคุณ ไม่มีโฆษณา ·{" "}
        <Link href="/privacy" className="text-slate-400 underline hover:text-slate-200">
          นโยบายความเป็นส่วนตัว
        </Link>
      </p>
    </>
  );
}
