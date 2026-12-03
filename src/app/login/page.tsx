import { Suspense } from "react";
import { redirect } from "next/navigation";
import { demoLogin } from "@/app/actions";
import { SubmitButton } from "@/components/buttons";
import { LoginForm } from "@/components/LoginForm";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/supabase";

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6 rounded-2xl border border-slate-800 bg-slate-900 p-8">
      <div>
        <h1 className="text-2xl font-bold">เข้าสู่ระบบ</h1>
        <p className="mt-1 text-sm text-slate-400">เพื่อติดตามเรื่อง และจดว่ามีเล่มไหนแล้ว</p>
      </div>
      <Suspense>
        <LoginBody searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function LoginBody({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  if (await getCurrentUser()) redirect("/shelf");
  const { error } = await searchParams;

  return (
    <>
      {error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-300">ลิงก์หมดอายุหรือใช้ไปแล้ว ลองขอลิงก์ใหม่อีกครั้ง</p>}
      {isDemoMode ? (
        <form action={demoLogin} className="flex flex-col gap-3">
          <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-300">
            ยังไม่ได้ตั้งค่า Supabase จึงใช้การล็อกอินแบบทดลอง ข้อมูลจะเก็บไว้ในเบราว์เซอร์นี้เท่านั้น
          </p>
          <SubmitButton className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-700">
            เข้าสู่ระบบแบบทดลอง
          </SubmitButton>
        </form>
      ) : (
        <LoginForm />
      )}
    </>
  );
}
