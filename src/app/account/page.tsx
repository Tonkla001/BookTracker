import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { DeleteAccountForm } from "@/components/account";
import { getCurrentUser } from "@/lib/auth";
import { getLibrary } from "@/lib/library";

export const metadata: Metadata = { title: "บัญชีของฉัน – NextVol", robots: { index: false } };

export default function AccountPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-bold">บัญชีของฉัน</h1>
      <Suspense fallback={<div className="h-80 skeleton rounded-2xl" />}>
        <Account />
      </Suspense>
    </div>
  );
}

async function Account() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=%2Faccount");
  const library = await getLibrary(user);
  const type = user.guest ? "บัญชีทดลอง (ไม่มีอีเมล)" : user.demo ? "โหมดทดลอง (เก็บในเบราว์เซอร์นี้)" : "เข้าสู่ระบบด้วยอีเมล";

  return (
    <>
      <Card title="ข้อมูลบัญชี">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          {!user.guest && !user.demo && (
            <>
              <dt className="text-slate-400">อีเมล</dt>
              <dd className="break-all">{user.email}</dd>
            </>
          )}
          <dt className="text-slate-400">ประเภท</dt>
          <dd>{type}</dd>
          <dt className="text-slate-400">ติดตาม</dt>
          <dd>{library.followed.size} เรื่อง</dd>
          <dt className="text-slate-400">เล่มที่มี</dt>
          <dd>{library.owned.size} เล่ม</dd>
        </dl>
        {user.guest && (
          <p className="mt-4 rounded-lg bg-amber-500/10 p-3 text-sm text-amber-200">
            บัญชีทดลองจะถูกลบอัตโนมัติหลังสร้างไว้ 7 วัน และออกจากระบบแล้วกลับเข้ามาไม่ได้ ถ้าอยากเก็บข้อมูลไว้ถาวรให้เข้าสู่ระบบด้วยอีเมล
          </p>
        )}
      </Card>

      <Card title="ข้อมูลของฉัน">
        <p className="text-sm text-slate-400">ดาวน์โหลดทุกอย่างที่เว็บเก็บเกี่ยวกับคุณ เป็นไฟล์ JSON (เรื่องที่ติดตาม เล่มที่มี และข้อมูลเล่มที่เคยแจ้ง)</p>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          <a href="/account/export" download className="rounded-lg border border-slate-700 px-3 py-2 hover:bg-slate-800">
            ดาวน์โหลดข้อมูลของฉัน
          </a>
          <Link href="/calendar#sync" className="rounded-lg border border-slate-700 px-3 py-2 hover:bg-slate-800">
            เพิ่มวันวางขายลงปฏิทิน
          </Link>
          <Link href="/privacy" className="rounded-lg px-3 py-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100">
            นโยบายความเป็นส่วนตัว
          </Link>
        </div>
      </Card>

      <section className="rounded-2xl border border-red-500/30 bg-red-950/20 p-5">
        <h2 className="text-lg font-semibold text-red-200">ลบบัญชี</h2>
        <p className="mt-1 text-sm text-slate-300">
          ลบบัญชีพร้อมเรื่องที่ติดตาม เล่มที่มี ข้อมูลเล่มที่เคยแจ้ง และลิงก์ปฏิทินส่วนตัว ทั้งหมดจะหายทันทีและกู้คืนไม่ได้
          {!user.guest && !user.demo && " (ถ้าเข้าสู่ระบบด้วยอีเมลเดิมอีกครั้ง จะได้บัญชีใหม่ที่ว่างเปล่า)"}
        </p>
        <div className="mt-4">
          <DeleteAccountForm />
        </div>
      </section>
    </>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}
