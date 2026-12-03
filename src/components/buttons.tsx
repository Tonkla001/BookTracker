"use client";

import { useFormStatus } from "react-dom";

/** ปุ่ม submit ที่จางลงระหว่างรอ server action ทำงาน */
export function SubmitButton({ children, className = "", title }: { children: React.ReactNode; className?: string; title?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} title={title} className={`${className} disabled:cursor-wait disabled:opacity-50`}>
      {children}
    </button>
  );
}
