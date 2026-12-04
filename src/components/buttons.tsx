"use client";

import { useFormStatus } from "react-dom";

/** ปุ่ม submit ที่จางลงระหว่างรอ server action ทำงาน (ใส่ name/value ได้ เมื่อฟอร์มมีหลายปุ่ม) */
export function SubmitButton({
  children,
  className = "",
  title,
  name,
  value,
}: {
  children: React.ReactNode;
  className?: string;
  title?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      title={title}
      className={`${className} disabled:cursor-wait disabled:opacity-50`}
    >
      {children}
    </button>
  );
}
