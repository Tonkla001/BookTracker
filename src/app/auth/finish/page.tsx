import { FinishLogin } from "@/components/FinishLogin";

export default function FinishLoginPage() {
  return (
    <div className="mx-auto max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-8">
      <h1 className="mb-4 text-2xl font-bold">เข้าสู่ระบบ</h1>
      <FinishLogin />
    </div>
  );
}
