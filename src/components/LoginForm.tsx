"use client";

import { useActionState } from "react";
import { sendMagicLink, type LoginState } from "@/app/actions";
import { SubmitButton } from "./buttons";

export function LoginForm() {
  const [state, action] = useActionState<LoginState, FormData>(sendMagicLink, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="text-sm font-medium" htmlFor="email">
        อีเมล
      </label>
      <input
        id="email"
        name="email"
        type="email"
        required
        placeholder="you@example.com"
        className="rounded-lg border border-slate-700 bg-slate-950 px-4 py-2.5 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30"
      />
      <SubmitButton className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-700">
        ส่งลิงก์เข้าสู่ระบบ
      </SubmitButton>
      {state && (
        <p className={`text-sm ${state.ok ? "text-emerald-400" : "text-red-400"}`} role="status">
          {state.message}
        </p>
      )}
    </form>
  );
}
