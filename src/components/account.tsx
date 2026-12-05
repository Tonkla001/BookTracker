"use client";

import { useActionState, useState } from "react";
import { deleteMyAccount } from "@/app/actions";
import { DELETE_CONFIRM_TEXT } from "@/lib/validate";
import { SubmitButton } from "./buttons";
import { toast } from "./toast";

/** ฟอร์มลบบัญชี: ต้องพิมพ์คำยืนยันก่อนปุ่มถึงจะกดได้ */
export function DeleteAccountForm() {
  const [state, action] = useActionState(deleteMyAccount, null);
  const [text, setText] = useState("");
  const ready = text.trim() === DELETE_CONFIRM_TEXT;

  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="text-slate-300">
          พิมพ์ <strong className="text-red-300">{DELETE_CONFIRM_TEXT}</strong> เพื่อยืนยัน
        </span>
        <input
          name="confirm"
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 outline-none focus:border-red-400"
        />
      </label>
      {state && (
        <p role="alert" className="text-sm text-red-300">
          {state.message}
        </p>
      )}
      <SubmitButton
        disabled={!ready}
        className="self-start rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
      >
        ลบบัญชีและข้อมูลทั้งหมด
      </SubmitButton>
    </form>
  );
}

/** ช่องแสดงลิงก์พร้อมปุ่มคัดลอก */
export function CopyField({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex gap-2">
      <input
        readOnly
        value={value}
        aria-label={label}
        onFocus={(e) => e.currentTarget.select()}
        className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-300"
      />
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            toast("คัดลอกลิงก์แล้ว", "success");
          } catch {
            toast("คัดลอกไม่ได้ ลองกดค้างที่ช่องแล้วคัดลอกเอง", "info");
          }
        }}
        className="shrink-0 rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800"
      >
        คัดลอก
      </button>
    </div>
  );
}
