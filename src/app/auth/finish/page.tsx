import { FinishLogin } from "@/components/FinishLogin";

export default function FinishLoginPage() {
  return (
    <div className="mx-auto max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900 p-8">
      <h1 className="mb-4 text-2xl font-bold">เข้าสู่ระบบ</h1>
      <FinishLogin />
    </div>
  );
}
