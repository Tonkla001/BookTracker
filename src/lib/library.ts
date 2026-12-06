// ข้อมูลส่วนตัวของผู้ใช้: เรื่องที่ติดตาม และเล่มที่มีแล้ว
// - โหมด Supabase: เก็บในตาราง follows และ owned_volumes (RLS ให้แต่ละคนเห็นเฉพาะของตัวเอง)
// - โหมดทดลอง: เก็บใน cookie ของเบราว์เซอร์ (เหมาะกับการเดโมเท่านั้น)

import { cookies } from "next/headers";
import type { CurrentUser } from "./auth";
import { getServerSupabase } from "./supabase";

export interface Library {
  followed: Set<number>;
  owned: Set<number>;
}

const DEMO_LIBRARY_COOKIE = "demo_library";

async function readDemo(): Promise<Library> {
  try {
    const raw = (await cookies()).get(DEMO_LIBRARY_COOKIE)?.value;
    const data = raw ? (JSON.parse(raw) as { f?: number[]; o?: number[] }) : {};
    return { followed: new Set(data.f ?? []), owned: new Set(data.o ?? []) };
  } catch {
    return { followed: new Set(), owned: new Set() };
  }
}

async function writeDemo(lib: Library) {
  (await cookies()).set(DEMO_LIBRARY_COOKIE, JSON.stringify({ f: [...lib.followed], o: [...lib.owned] }), {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });
}

export async function clearDemoLibrary() {
  (await cookies()).delete(DEMO_LIBRARY_COOKIE);
}

export async function getLibrary(user: CurrentUser | null): Promise<Library> {
  if (!user) return { followed: new Set(), owned: new Set() };
  if (user.demo) return readDemo();

  const supabase = await getServerSupabase();
  const [follows, owned] = await Promise.all([
    supabase.from("follows").select("edition_id"),
    supabase.from("owned_volumes").select("volume_id"),
  ]);
  if (follows.error) throw follows.error;
  if (owned.error) throw owned.error;
  return {
    followed: new Set(follows.data.map((r) => r.edition_id)),
    owned: new Set(owned.data.map((r) => r.volume_id)),
  };
}

/**
 * สำหรับปุ่มบุ๊กมาร์กบนการ์ด: เรื่องที่ติดตาม (null = ยังไม่ล็อกอิน)
 * อ่านไม่สำเร็จได้ undefined การ์ดจะซ่อนปุ่มไป แทนที่จะทำให้รายการเรื่องทั้งหน้าพัง หรือแสดงสถานะผิด
 */
export async function getFollowedForCards(user: CurrentUser | null): Promise<Set<number> | null | undefined> {
  if (!user) return null;
  if (user.demo) return (await readDemo()).followed;
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.from("follows").select("edition_id");
  if (error) {
    console.error("[getFollowedForCards]", error.message);
    return undefined;
  }
  return new Set(data.map((r) => r.edition_id));
}

export async function setFollow(user: CurrentUser, editionId: number, on: boolean) {
  if (user.demo) {
    const lib = await readDemo();
    if (on) lib.followed.add(editionId);
    else lib.followed.delete(editionId);
    return writeDemo(lib);
  }
  const supabase = await getServerSupabase();
  const { error } = on
    ? await supabase.from("follows").upsert({ user_id: user.id, edition_id: editionId })
    : await supabase.from("follows").delete().eq("user_id", user.id).eq("edition_id", editionId);
  if (error) throw error;
}

export async function setOwned(user: CurrentUser, volumeIds: number[], on: boolean) {
  if (volumeIds.length === 0) return;
  if (user.demo) {
    const lib = await readDemo();
    for (const id of volumeIds) {
      if (on) lib.owned.add(id);
      else lib.owned.delete(id);
    }
    return writeDemo(lib);
  }
  const supabase = await getServerSupabase();
  const { error } = on
    ? await supabase.from("owned_volumes").upsert(volumeIds.map((volume_id) => ({ user_id: user.id, volume_id })))
    : await supabase.from("owned_volumes").delete().eq("user_id", user.id).in("volume_id", volumeIds);
  if (error) throw error;
}
