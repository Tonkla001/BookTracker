import Link from "next/link";
import { logout } from "@/app/actions";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/submissions";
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
  const admin = await isAdmin(user);
  return (
    <div className="flex items-center gap-3 text-sm">
      {admin && (
        <Link href="/admin" className="rounded-md bg-blue-500/15 px-2 py-1 font-medium text-blue-300 hover:bg-blue-500/25">
          แอดมิน
        </Link>
      )}
      <span className="hidden text-slate-400 sm:inline">{user.email}</span>
      <form action={logout}>
        <SubmitButton className="text-slate-400 hover:text-slate-100">ออกจากระบบ</SubmitButton>
      </form>
    </div>
  );
}
