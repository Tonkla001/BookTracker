"use client";

import { useFormStatus } from "react-dom";

/** ปุ่ม submit ที่จางลงระหว่างรอ server action ทำงาน (ใส่ name/value ได้ เมื่อฟอร์มมีหลายปุ่ม) */
export function SubmitButton({
  children,
  className = "",
  title,
  name,
  value,
  disabled = false,
}: {
  children: React.ReactNode;
  className?: string;
  title?: string;
  name?: string;
  value?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending || disabled}
      title={title}
      // ลูกศรหมุนเฉพาะตอนรอเซิร์ฟเวอร์ ถ้าปุ่มปิดเพราะข้อมูลยังไม่ครบ ให้เป็นเครื่องหมายห้าม
      className={`${className} ${pending ? "cursor-wait" : "disabled:cursor-not-allowed"} disabled:opacity-50`}
    >
      {children}
    </button>
  );
}
