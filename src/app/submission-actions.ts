"use server";

import { redirect } from "next/navigation";
import { refresh, revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/submissions";
import { getServerSupabase, isDemoMode } from "@/lib/supabase";
import { parseNewEdition, parseVolumeSubmission, reader } from "@/lib/validate";

export type FormState = {
  ok: boolean;
  message: string;
  errors?: Record<string, string>;
  /** ค่าที่กรอกไว้ ส่งกลับไปเติมฟอร์มเมื่อมีข้อผิดพลาด (React ล้างฟอร์มหลังส่งทุกครั้ง) */
  values?: Record<string, string>;
} | null;

function valuesOf(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of form) if (typeof v === "string" && !k.startsWith("$")) out[k] = v;
  return out;
}

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

async function requireAdmin() {
  const user = await requireUser();
  if (!(await isAdmin(user))) throw new Error("ต้องเป็นแอดมิน");
  return user;
}

// ---------- ผู้ใช้ส่งข้อมูลเล่ม ----------

export async function submitVolume(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  if (isDemoMode || user.demo) return { ok: false, message: "โหมดทดลองส่งข้อมูลไม่ได้ ต้องเชื่อมต่อ Supabase ก่อน" };
  if (user.guest) return { ok: false, message: "บัญชีทดลองส่งข้อมูลไม่ได้ กรุณาเข้าสู่ระบบด้วยอีเมล" };

  const parsed = parseVolumeSubmission(reader(formData));
  if (!parsed.ok) return { ok: false, message: "กรุณาแก้ข้อมูลที่ไฮไลต์ไว้", errors: parsed.errors, values: valuesOf(formData) };

  const supabase = await getServerSupabase();
  // user_id ใส่ให้อัตโนมัติจาก auth.uid() ในฐานข้อมูล ผู้ใช้ปลอมเป็นคนอื่นไม่ได้
  const { error } = await supabase.from("submissions").insert(parsed.data);
  if (error) {
    console.error("[submitVolume]", error.code, error.message);
    return { ok: false, message: "ส่งข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง", values: valuesOf(formData) };
  }
  revalidatePath("/submit");
  revalidatePath("/admin");
  return { ok: true, message: "ส่งข้อมูลแล้ว ขอบคุณครับ! แอดมินจะตรวจกับประกาศต้นทางก่อนขึ้นเว็บ" };
}

// ---------- แอดมินอนุมัติ / ปฏิเสธ ----------

export async function reviewSubmission(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) throw new Error("id ไม่ถูกต้อง");
  const decision = formData.get("decision");
  const note = String(formData.get("note") ?? "").slice(0, 500);

  const supabase = await getServerSupabase();
  const fn = decision === "approve" ? "approve_submission" : "reject_submission";
  const { error } = await supabase.rpc(fn, { submission_id: id, note });
  if (error) {
    console.error(`[${fn}]`, error.message);
    throw new Error("บันทึกไม่สำเร็จ");
  }
  revalidatePath("/admin");
  refresh();
}

// ---------- แอดมินเพิ่มฉบับแปลไทย ----------

export async function addEdition(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = parseNewEdition(reader(formData));
  if (!parsed.ok) return { ok: false, message: "กรุณาแก้ข้อมูลที่ไฮไลต์ไว้", errors: parsed.errors, values: valuesOf(formData) };
  const d = parsed.data;
  const supabase = await getServerSupabase();

  let publisherId = d.publisher_id;
  if (d.new_publisher) {
    const { data, error } = await supabase.from("publishers").insert({ name: d.new_publisher }).select("id").single();
    if (error) {
      return error.code === "23505"
        ? { ok: false, message: "มีสำนักพิมพ์ชื่อนี้แล้ว เลือกจากรายการแทน", errors: { newPublisher: "ชื่อซ้ำ" }, values: valuesOf(formData) }
        : { ok: false, message: "เพิ่มสำนักพิมพ์ไม่สำเร็จ" };
    }
    publisherId = data.id;
  }

  let seriesId = d.series_id;
  let slug: string | null = null;
  if (d.new_series) {
    const { data, error } = await supabase.from("series").insert(d.new_series).select("id, slug").single();
    if (error) {
      return error.code === "23505"
        ? { ok: false, message: "มีเรื่องที่ใช้ slug นี้แล้ว เลือกจากรายการ หรือใส่ slug อื่น", errors: { slug: "ซ้ำ" }, values: valuesOf(formData) }
        : { ok: false, message: "เพิ่มเรื่องไม่สำเร็จ" };
    }
    seriesId = data.id;
    slug = data.slug;
  }

  const { error } = await supabase
    .from("thai_editions")
    .insert({ series_id: seriesId, publisher_id: publisherId, format: d.format, status: d.status });
  if (error) {
    console.error("[addEdition]", error.code, error.message);
    return { ok: false, message: "เพิ่มฉบับไทยไม่สำเร็จ" };
  }
  if (!slug) {
    const { data } = await supabase.from("series").select("slug").eq("id", seriesId!).single();
    slug = data?.slug ?? null;
  }
  revalidatePath("/admin");
  return { ok: true, message: `เพิ่มแล้ว${slug ? ` ดูได้ที่ /series/${slug}` : ""} ต่อไปส่งข้อมูลเล่มผ่านหน้า "แจ้งข้อมูลเล่ม"` };
}
