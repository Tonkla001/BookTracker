"use client";

import { useEffect, useState } from "react";

// ข้อความแจ้งเตือนเล็ก ๆ มุมจอ: เรียก toast("...") จากที่ไหนก็ได้ฝั่งเบราว์เซอร์ แล้ว <Toaster /> ใน layout จะแสดงให้
const EVENT = "nextvol:toast";

type Tone = "success" | "info";
interface ToastItem {
  id: number;
  message: string;
  tone: Tone;
}

export function toast(message: string, tone: Tone = "success") {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { message, tone } }));
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    let next = 0;
    const onToast = (e: Event) => {
      const { message, tone } = (e as CustomEvent<{ message: string; tone: Tone }>).detail;
      const id = ++next;
      // เก็บไว้ไม่เกิน 3 อัน ของเก่าหายไปก่อน
      setItems((list) => [...list.slice(-2), { id, message, tone }]);
      setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 3200);
    };
    window.addEventListener(EVENT, onToast);
    return () => window.removeEventListener(EVENT, onToast);
  }, []);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:px-6"
    >
      {items.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex animate-fade-up items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium shadow-2xl backdrop-blur ${
            t.tone === "success" ? "border-emerald-400/30 bg-emerald-950/90 text-emerald-200" : "border-slate-600 bg-slate-900/95 text-slate-200"
          }`}
        >
          <span aria-hidden="true">{t.tone === "success" ? "✓" : "ℹ"}</span>
          {t.message}
        </div>
      ))}
    </div>
  );
}

/**
 * ฟอร์มที่เรียก server action แล้วขึ้น toast เมื่อเสร็จ
 * ใช้แทน <form action={...}> ในหน้า server component ได้เลย
 */
export function ActionForm({
  action,
  message,
  tone = "success",
  className,
  children,
}: {
  action: (formData: FormData) => Promise<void>;
  message: string;
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <form
      className={className}
      action={async (formData) => {
        await action(formData);
        toast(message, tone);
      }}
    >
      {children}
    </form>
  );
}
