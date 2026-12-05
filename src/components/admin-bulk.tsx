"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { reviewSubmission, reviewSubmissions, type FormState } from "@/app/submission-actions";
import { SubmitButton } from "./buttons";

/** id ของฟอร์มตรวจหลายรายการ ช่องติ๊กในแต่ละการ์ดผูกกับฟอร์มนี้ด้วย attribute form= (การ์ดมีฟอร์มของตัวเองซ้อนกันไม่ได้) */
export const BULK_FORM_ID = "bulk-review";

function boxes(): HTMLInputElement[] {
  return [...document.querySelectorAll<HTMLInputElement>(`input[type=checkbox][name=ids][form="${BULK_FORM_ID}"]`)];
}

/** ช่องติ๊กเลือกคำขอในการ์ดรอตรวจ */
export function BulkCheckbox({ id, label }: { id: number; label: string }) {
  return (
    <input
      type="checkbox"
      name="ids"
      value={id}
      form={BULK_FORM_ID}
      aria-label={`เลือก ${label}`}
      className="size-5 shrink-0 accent-blue-500"
    />
  );
}

/** แถบตรวจหลายรายการ: เลือกทั้งหมด แล้วอนุมัติ/ไม่อนุมัติที่เลือกในครั้งเดียว */
export function BulkReviewBar({ total }: { total: number }) {
  const [state, action] = useActionState<FormState, FormData>(reviewSubmissions, null);
  const [selected, setSelected] = useState(0);
  const allRef = useRef<HTMLInputElement>(null);

  // นับจำนวนที่ติ๊กไว้ ทุกครั้งที่ช่องติ๊กเปลี่ยน และหลังบันทึก (รายการที่ตรวจแล้วจะหายไปจากหน้า)
  useEffect(() => {
    const count = () => {
      const list = boxes();
      const n = list.filter((b) => b.checked).length;
      setSelected(n);
      if (allRef.current) {
        allRef.current.checked = list.length > 0 && n === list.length;
        allRef.current.indeterminate = n > 0 && n < list.length;
      }
    };
    count();
    // หลังบันทึก React ล้างช่องติ๊กของฟอร์ม นับใหม่อีกรอบหลังหน้าจออัปเดต
    const frame = requestAnimationFrame(count);
    document.addEventListener("change", count);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("change", count);
    };
  }, [state, total]);

  const toggleAll = (checked: boolean) => {
    for (const b of boxes()) b.checked = checked;
    setSelected(checked ? boxes().length : 0);
  };

  return (
    <form
      id={BULK_FORM_ID}
      action={action}
      className="sticky top-2 z-10 mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/95 p-3 shadow-lg backdrop-blur"
    >
      <label className="flex items-center gap-2 text-sm">
        <input ref={allRef} type="checkbox" onChange={(e) => toggleAll(e.target.checked)} className="size-5 accent-blue-500" />
        เลือกทั้งหมด
      </label>
      <span className="text-sm text-slate-400" aria-live="polite">
        เลือกแล้ว {selected} จาก {total}
      </span>
      <input
        name="note"
        placeholder="ข้อความถึงผู้ส่ง (ใช้กับทุกรายการที่เลือก)"
        aria-label="ข้อความถึงผู้ส่ง ใช้กับทุกรายการที่เลือก"
        maxLength={500}
        className="min-w-48 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm outline-none focus:border-blue-500"
      />
      <SubmitButton
        name="decision"
        value="approve"
        disabled={selected === 0}
        className="rounded-lg bg-emerald-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-800"
      >
        อนุมัติที่เลือก
      </SubmitButton>
      <SubmitButton
        name="decision"
        value="reject"
        disabled={selected === 0}
        className="rounded-lg border border-slate-700 px-4 py-1.5 text-sm hover:bg-slate-800"
      >
        ไม่อนุมัติที่เลือก
      </SubmitButton>
      {state && (
        <p role="status" className={`w-full text-sm ${state.ok ? "text-emerald-300" : "text-red-300"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}

/** ปุ่มอนุมัติ/ไม่อนุมัติของคำขอเดียว ถ้าบันทึกไม่สำเร็จจะบอกสาเหตุในการ์ด ไม่ทำให้ทั้งหน้าพัง */
export function ReviewForm({ id }: { id: number }) {
  const [state, action] = useActionState<FormState, FormData>(reviewSubmission, null);
  return (
    <form action={action} className="mt-3 flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <input
        name="note"
        placeholder="ข้อความถึงผู้ส่ง (ถ้ามี)"
        aria-label="ข้อความถึงผู้ส่ง"
        maxLength={500}
        className="min-w-48 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm outline-none focus:border-blue-500"
      />
      <SubmitButton name="decision" value="approve" className="rounded-lg bg-emerald-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-800">
        อนุมัติ
      </SubmitButton>
      <SubmitButton name="decision" value="reject" className="rounded-lg border border-slate-700 px-4 py-1.5 text-sm hover:bg-slate-800">
        ไม่อนุมัติ
      </SubmitButton>
      {state && !state.ok && (
        <p role="alert" className="w-full rounded-lg bg-red-500/10 p-2 text-sm text-red-300">
          {state.message}
        </p>
      )}
    </form>
  );
}
