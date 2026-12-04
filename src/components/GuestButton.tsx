import { startGuest } from "@/app/actions";
import { SubmitButton } from "./buttons";

/** ปุ่ม "ลองใช้เลย": เข้าใช้ด้วยบัญชีทดลองที่มีเรื่องตัวอย่างใส่ไว้ให้ ไม่ต้องกรอกอีเมล */
export function GuestButton({ className = "", children = "ลองใช้เลย ไม่ต้องสมัคร" }: { className?: string; children?: React.ReactNode }) {
  return (
    <form action={startGuest}>
      <SubmitButton className={className}>{children}</SubmitButton>
    </form>
  );
}
