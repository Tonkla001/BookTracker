import Link from "next/link";
import { logout } from "@/app/actions";
import { getCurrentUser } from "@/lib/auth";
import { SubmitButton } from "./buttons";

export async function UserMenu() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/login" className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700">
        เข้าสู่ระบบ
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="hidden text-slate-400 sm:inline">{user.email}</span>
      <form action={logout}>
        <SubmitButton className="text-slate-400 hover:text-slate-100">ออกจากระบบ</SubmitButton>
      </form>
    </div>
  );
}
