"use client";

import Link from "next/link";
import { useOptimistic } from "react";
import { toggleFollow } from "@/app/actions";
import { Icon } from "./icons";
import { toast } from "./toast";

const base = "grid h-9 w-9 place-items-center rounded-full shadow-lg ring-1 backdrop-blur transition-colors";
const off = "bg-slate-950/75 text-white ring-white/25 hover:bg-slate-950/95";
const on = "bg-blue-600 text-white ring-blue-300/40 hover:bg-blue-700";

/**
 * ปุ่มบุ๊กมาร์กมุมปกบนการ์ด: กดติดตาม/เลิกติดตามได้จากหน้าแรกและหน้าค้นหา ไม่ต้องเข้าหน้าเรื่อง
 * following = null คือยังไม่ล็อกอิน ปุ่มจะพาไปหน้าเข้าสู่ระบบ (แบบเดียวกับปุ่ม "+ ติดตาม" ในหน้าเรื่อง)
 * label = ชื่อเรื่องพร้อมประเภท เพราะเรื่องเดียวกันมีได้ทั้งมังงะและไลท์โนเวล โปรแกรมอ่านหน้าจอจะได้แยกออก
 */
export function FollowBookmark({ editionId, label, following }: { editionId: number; label: string; following: boolean | null }) {
  const [state, setState] = useOptimistic({ following: following ?? false, touched: false });

  if (following === null) {
    return (
      <Link href="/login" aria-label={`ติดตาม ${label}`} title="เข้าสู่ระบบเพื่อติดตามเรื่องนี้" className={`${base} ${off}`}>
        <Icon name="bookmark" className="h-[18px] w-[18px]" />
      </Link>
    );
  }

  return (
    <form
      action={async (formData) => {
        const now = formData.get("on") === "1";
        setState({ following: now, touched: true });
        await toggleFollow(formData);
        toast(now ? `ติดตาม ${label} แล้ว ดูได้ที่หน้าชั้นหนังสือ` : `เลิกติดตาม ${label} แล้ว`, now ? "success" : "info");
      }}
    >
      <input type="hidden" name="editionId" value={editionId} />
      <input type="hidden" name="on" value={state.following ? "0" : "1"} />
      <button
        type="submit"
        aria-label={`ติดตาม ${label}`}
        aria-pressed={state.following}
        title={state.following ? "กำลังติดตาม (กดเพื่อเลิกติดตาม)" : "ติดตามเรื่องนี้"}
        className={`${base} ${state.following ? on : off}`}
      >
        <span key={String(state.following)} className={`inline-block ${state.touched ? "animate-pop" : ""}`}>
          <Icon name="bookmark" className={`h-[18px] w-[18px] ${state.following ? "fill-current" : ""}`} />
        </span>
      </button>
    </form>
  );
}
