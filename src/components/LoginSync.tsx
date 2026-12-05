"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { safeNextPath } from "@/lib/validate";

const NEXT_KEY = "nextvol:next";
/** จำหน้าที่จะกลับไปไว้ 1 ชั่วโมง (เท่าอายุลิงก์ในอีเมล) กันพากลับไปหน้าเก่าในการล็อกอินครั้งหลัง ๆ */
const NEXT_TTL_MS = 60 * 60 * 1000;

/**
 * อยู่ในหน้า /login
 * 1) แถบด้านบนอยู่ใน layout ซึ่ง Next.js ไม่ render ใหม่ตอนเปลี่ยนหน้าในเว็บ ถ้า session หมดอายุแล้วถูกพามาหน้านี้
 *    แถบด้านบนจะยังโชว์อีเมลเหมือนล็อกอินอยู่ จึงสั่ง refresh ให้ตรงกับความจริง
 * 2) จำหน้าที่ผู้ใช้จะไป (?next=) ไว้ในเบราว์เซอร์ เพราะลิงก์ในอีเมลอาจเปิดในแท็บใหม่ แล้ว /auth/finish จะพากลับไปหน้านั้น
 */
export function LoginSync({ next }: { next: string | null }) {
  const router = useRouter();
  const checked = useRef(false);
  useEffect(() => {
    if (next) localStorage.setItem(NEXT_KEY, JSON.stringify({ path: next, at: Date.now() }));
  }, [next]);
  // ตรวจครั้งเดียวตอนเปิดหน้านี้เท่านั้น: ถ้าตรวจซ้ำหลังกด "ลองใช้เลย" (แถบด้านบนเพิ่งเปลี่ยนเป็นล็อกอินแล้ว)
  // จะสั่ง refresh ซ้อนกับการเปลี่ยนหน้าครั้งถัดไป ทำให้คลิกของผู้ใช้หายได้
  useEffect(() => {
    if (checked.current) return;
    checked.current = true;
    if (document.querySelector('header a[href="/account"]')) router.refresh();
  }, [router]);
  return null;
}

/** หน้าที่จำไว้ก่อนล็อกอิน (ใช้ครั้งเดียวแล้วลบ) หรือ null */
export function takeNextPath(): string | null {
  try {
    const raw = localStorage.getItem(NEXT_KEY);
    localStorage.removeItem(NEXT_KEY);
    if (!raw) return null;
    const { path, at } = JSON.parse(raw) as { path?: unknown; at?: unknown };
    if (typeof at !== "number" || Date.now() - at > NEXT_TTL_MS) return null;
    return safeNextPath(path);
  } catch {
    return null;
  }
}
