"use server";

import { redirect } from "next/navigation";
import { refresh, revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/submissions";
import { getServerSupabase, isDemoMode } from "@/lib/supabase";
import { isHttpUrl, parseEditionAniList, parseEditionAnnouncement, parseIdList, parseNewEdition, parseVolumeBatch, parseVolumeEdit, parseVolumeSubmission, reader } from "@/lib/validate";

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

/**
 * ตรวจสิทธิ์แอดมิน คืนข้อความผิดพลาดแทนการ throw
 * (throw ใน Server Action ทำให้ทั้งหน้ากลายเป็นหน้า error ผู้ใช้ไม่รู้ว่าเกิดอะไรขึ้น)
 */
async function adminError(): Promise<string | null> {
  const user = await requireUser();
  if (await isAdmin(user)) return null;
  return "บัญชีนี้ไม่มีสิทธิ์แอดมิน หรือการเข้าสู่ระบบหมดอายุแล้ว ลองรีเฟรชหน้า หรือออกจากระบบแล้วเข้าใหม่";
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
  // คงเรื่องและลิงก์ประกาศไว้ให้ส่งเล่มถัดไปต่อได้เลย (ประกาศเดียวมักมีหลายเล่ม)
  return {
    ok: true,
    message: `ส่งข้อมูลเล่ม ${parsed.data.volume_number} แล้ว ขอบคุณครับ! แอดมินจะตรวจกับประกาศต้นทางก่อนขึ้นเว็บ`,
    values: { editionId: String(parsed.data.edition_id), sourceUrl: parsed.data.source_url },
  };
}

// ---------- แอดมินอนุมัติ / ปฏิเสธ ----------

export async function reviewSubmission(_prev: FormState, formData: FormData): Promise<FormState> {
  const denied = await adminError();
  if (denied) return { ok: false, message: denied };
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) return { ok: false, message: "ไม่พบคำขอนี้ ลองรีเฟรชหน้า" };
  const decision = formData.get("decision");
  if (decision !== "approve" && decision !== "reject") return { ok: false, message: "ไม่รู้ว่าจะอนุมัติหรือปฏิเสธ ลองกดใหม่อีกครั้ง" };
  const note = String(formData.get("note") ?? "").slice(0, 500);

  const supabase = await getServerSupabase();
  const fn = decision === "approve" ? "approve_submission" : "reject_submission";
  const { error } = await supabase.rpc(fn, { submission_id: id, note });
  if (error) {
    console.error(`[${fn}]`, id, error.code, error.message);
    // หน้านี้แอดมินเห็นคนเดียว จึงบอกข้อความจากฐานข้อมูลตรง ๆ ให้รู้สาเหตุ
    return { ok: false, message: `บันทึกไม่สำเร็จ: ${error.message}` };
  }
  revalidatePath("/admin");
  refresh();
  return { ok: true, message: decision === "approve" ? "อนุมัติแล้ว" : "ไม่อนุมัติแล้ว" };
}

/** แอดมินอนุมัติ / ปฏิเสธหลายคำขอพร้อมกัน (ติ๊กเลือกจากรายการรอตรวจ) */
export async function reviewSubmissions(_prev: FormState, formData: FormData): Promise<FormState> {
  const denied = await adminError();
  if (denied) return { ok: false, message: denied };
  const ids = parseIdList(formData.getAll("ids"));
  if (ids.length === 0) return { ok: false, message: "ยังไม่ได้เลือกคำขอ" };
  const decision = formData.get("decision");
  if (decision !== "approve" && decision !== "reject") return { ok: false, message: "ไม่รู้ว่าจะอนุมัติหรือปฏิเสธ" };
  const note = String(formData.get("note") ?? "").slice(0, 500);

  const supabase = await getServerSupabase();
  const fn = decision === "approve" ? "approve_submission" : "reject_submission";
  // ทำทีละรายการ ให้รายการที่ผิดพลาดไม่ทำให้รายการอื่นไม่ถูกบันทึก (แต่ละ rpc เป็น transaction ของตัวเอง)
  const failed: number[] = [];
  let lastError = "";
  for (const id of ids) {
    const { error } = await supabase.rpc(fn, { submission_id: id, note });
    if (error) {
      console.error(`[${fn}] bulk`, id, error.code, error.message);
      failed.push(id);
      lastError = error.message;
    }
  }
  revalidatePath("/admin");
  refresh();
  const done = ids.length - failed.length;
  const verb = decision === "approve" ? "อนุมัติ" : "ไม่อนุมัติ";
  return failed.length
    ? { ok: false, message: `${verb}แล้ว ${done} รายการ ไม่สำเร็จ ${failed.length} รายการ (#${failed.join(", #")}): ${lastError}` }
    : { ok: true, message: `${verb}แล้ว ${done} รายการ` };
}

// ---------- แอดมินเพิ่มฉบับแปลไทย ----------

export async function addEdition(_prev: FormState, formData: FormData): Promise<FormState> {
  const denied = await adminError();
  if (denied) return { ok: false, message: denied };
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

  const { error } = await supabase.from("thai_editions").insert({
    series_id: seriesId,
    publisher_id: publisherId,
    format: d.format,
    status: d.status,
    // ใส่เฉพาะเมื่อกรอก ฐานข้อมูลที่ยังไม่ได้รัน migration 0007/0008 จะยังเพิ่มฉบับแบบไม่ใส่ได้
    ...(d.anilist_id ? { anilist_id: d.anilist_id } : {}),
    ...(d.announced_on ? { announced_on: d.announced_on, announcement_url: d.announcement_url } : {}),
  });
  if (error) {
    console.error("[addEdition]", error.code, error.message);
    return {
      ok: false,
      message: missingEditionAniListColumn(error) ?? missingAnnouncementColumns(error) ?? "เพิ่มฉบับไทยไม่สำเร็จ",
      values: valuesOf(formData),
    };
  }
  if (!slug) {
    const { data } = await supabase.from("series").select("slug").eq("id", seriesId!).single();
    slug = data?.slug ?? null;
  }
  revalidatePath("/admin");
  return { ok: true, message: `เพิ่มแล้ว${slug ? ` ดูได้ที่ /series/${slug}` : ""} ต่อไปใส่ข้อมูลเล่มในช่อง "ใส่ข้อมูลหลายเล่ม" ด้านบน` };
}

/** ฐานข้อมูลจริงยังไม่มีคอลัมน์ thai_editions.anilist_id (ยังไม่ได้รัน migration 0007) */
function missingEditionAniListColumn(error: { code?: string; message: string }): string | null {
  return error.code === "PGRST204" || /anilist_id/.test(error.message)
    ? "ฐานข้อมูลยังไม่มีช่อง AniList ของฉบับ: รัน supabase/migrations/0007_edition_anilist.sql ใน SQL Editor ก่อน"
    : null;
}

/** ฐานข้อมูลจริงยังไม่มีคอลัมน์วันประกาศของฉบับ (ยังไม่ได้รัน migration 0008) */
function missingAnnouncementColumns(error: { code?: string; message: string }): string | null {
  return /announced_on|announcement_url/.test(error.message)
    ? "ฐานข้อมูลยังไม่มีช่องวันประกาศ: รัน supabase/migrations/0008_edition_announcement.sql ใน SQL Editor ก่อน"
    : null;
}

/** แอดมินตั้งวันประกาศและลิงก์ประกาศของฉบับ (ปุ่มในหน้าเรื่อง) ว่างทั้งคู่ = เอาออกจากหน้าลิขสิทธิ์ใหม่ */
export async function updateEditionAnnouncement(_prev: FormState, formData: FormData): Promise<FormState> {
  const denied = await adminError();
  if (denied) return { ok: false, message: denied };
  const parsed = parseEditionAnnouncement(reader(formData));
  if (!parsed.ok) return { ok: false, message: "กรุณาแก้ข้อมูลที่ไฮไลต์ไว้", errors: parsed.errors, values: valuesOf(formData) };
  const { id, announced_on, announcement_url } = parsed.data;

  const supabase = await getServerSupabase();
  const { data, error } = await supabase
    .from("thai_editions")
    .update({ announced_on, announcement_url })
    .eq("id", id)
    .select("id");
  if (error) {
    console.error("[updateEditionAnnouncement]", id, error.code, error.message);
    return { ok: false, message: missingAnnouncementColumns(error) ?? `บันทึกไม่สำเร็จ: ${error.message}`, values: valuesOf(formData) };
  }
  if (data.length === 0) return { ok: false, message: "ไม่พบฉบับนี้ อาจถูกลบไปแล้ว ลองรีเฟรชหน้า" };
  refresh();
  return { ok: true, message: announced_on ? "บันทึกวันประกาศลิขสิทธิ์แล้ว ฉบับนี้ขึ้นในหน้าลิขสิทธิ์ใหม่" : "เอาฉบับนี้ออกจากหน้าลิขสิทธิ์ใหม่แล้ว" };
}

/** แอดมินตั้ง AniList ของฉบับที่มีอยู่แล้ว (ปุ่มในหน้าเรื่อง) ช่องว่าง = กลับไปใช้ของเรื่อง */
export async function updateEditionAniList(_prev: FormState, formData: FormData): Promise<FormState> {
  const denied = await adminError();
  if (denied) return { ok: false, message: denied };
  const parsed = parseEditionAniList(reader(formData));
  if (!parsed.ok) return { ok: false, message: "กรุณาแก้ข้อมูลที่ไฮไลต์ไว้", errors: parsed.errors, values: valuesOf(formData) };
  const { id, anilist_id } = parsed.data;

  const supabase = await getServerSupabase();
  const { data, error } = await supabase.from("thai_editions").update({ anilist_id }).eq("id", id).select("id");
  if (error) {
    console.error("[updateEditionAniList]", id, error.code, error.message);
    return { ok: false, message: missingEditionAniListColumn(error) ?? `บันทึกไม่สำเร็จ: ${error.message}`, values: valuesOf(formData) };
  }
  if (data.length === 0) return { ok: false, message: "ไม่พบฉบับนี้ อาจถูกลบไปแล้ว ลองรีเฟรชหน้า" };
  refresh();
  return { ok: true, message: anilist_id ? `ฉบับนี้ใช้จำนวนเล่มญี่ปุ่นจาก AniList ${anilist_id} แล้ว` : "ฉบับนี้กลับไปใช้ข้อมูลต้นฉบับของเรื่องแล้ว" };
}

/**
 * แอดมินลบฉบับไทย (ปุ่มในหน้าเรื่อง) เช่นฉบับที่เพิ่มซ้ำโดยไม่ตั้งใจ
 * ฐานข้อมูลลบของที่ผูกกับฉบับนี้ตามไปด้วย (on delete cascade): เล่ม การติดตาม เล่มที่ผู้ใช้ติ๊กมีแล้ว และคำขอที่ส่งมา
 * ฉบับที่มีเล่มแล้วต้องพิมพ์ยืนยัน กันกดลบฉบับจริงพลาด
 */
export async function deleteEdition(_prev: FormState, formData: FormData): Promise<FormState> {
  const denied = await adminError();
  if (denied) return { ok: false, message: denied };
  const id = Number(formData.get("editionId"));
  if (!Number.isInteger(id) || id <= 0) return { ok: false, message: "ไม่พบฉบับนี้ ลองรีเฟรชหน้า" };

  const supabase = await getServerSupabase();
  const vols = await supabase.from("volumes").select("id", { count: "exact", head: true }).eq("edition_id", id);
  if (vols.error) {
    console.error("[deleteEdition] count", id, vols.error.message);
    return { ok: false, message: "อ่านข้อมูลฉบับไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }
  if ((vols.count ?? 0) > 0 && String(formData.get("confirm") ?? "").trim() !== "ลบฉบับ") {
    return { ok: false, message: `ฉบับนี้มี ${vols.count} เล่ม พิมพ์ "ลบฉบับ" เพื่อยืนยัน`, errors: { confirm: "พิมพ์ ลบฉบับ" } };
  }

  const { data, error } = await supabase.from("thai_editions").delete().eq("id", id).select("id");
  if (error) {
    console.error("[deleteEdition]", id, error.code, error.message);
    return { ok: false, message: `ลบไม่สำเร็จ: ${error.message}` };
  }
  if (data.length === 0) return { ok: false, message: "ไม่พบฉบับนี้ อาจถูกลบไปแล้ว ลองรีเฟรชหน้า" };
  revalidatePath("/admin");
  refresh();
  return { ok: true, message: "ลบฉบับแล้ว" };
}

// ---------- แอดมินแก้ / ลบเล่ม (ปุ่มในหน้าเรื่อง) ----------

export async function updateVolume(_prev: FormState, formData: FormData): Promise<FormState> {
  const denied = await adminError();
  if (denied) return { ok: false, message: denied };
  const parsed = parseVolumeEdit(reader(formData));
  if (!parsed.ok) return { ok: false, message: "กรุณาแก้ข้อมูลที่ไฮไลต์ไว้", errors: parsed.errors, values: valuesOf(formData) };
  const { id, ...fields } = parsed.data;

  const supabase = await getServerSupabase();
  // select() เพื่อรู้ว่ามีแถวถูกแก้จริงไหม: ถ้า RLS ไม่ให้แก้ Supabase จะไม่ error แต่ไม่มีแถวไหนเปลี่ยน
  const { data, error } = await supabase.from("volumes").update(fields).eq("id", id).select("number");
  if (error) {
    console.error("[updateVolume]", id, error.code, error.message);
    return { ok: false, message: `บันทึกไม่สำเร็จ: ${error.message}`, values: valuesOf(formData) };
  }
  if (data.length === 0) return { ok: false, message: "ไม่พบเล่มนี้ อาจถูกลบไปแล้ว ลองรีเฟรชหน้า" };
  refresh();
  return { ok: true, message: `บันทึกเล่ม ${data[0].number} แล้ว` };
}

export async function deleteVolume(_prev: FormState, formData: FormData): Promise<FormState> {
  const denied = await adminError();
  if (denied) return { ok: false, message: denied };
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) return { ok: false, message: "ไม่พบเล่มนี้ ลองรีเฟรชหน้า" };

  const supabase = await getServerSupabase();
  const { data, error } = await supabase.from("volumes").delete().eq("id", id).select("number");
  if (error) {
    console.error("[deleteVolume]", id, error.code, error.message);
    return { ok: false, message: `ลบไม่สำเร็จ: ${error.message}` };
  }
  if (data.length === 0) return { ok: false, message: "ไม่พบเล่มนี้ อาจถูกลบไปแล้ว ลองรีเฟรชหน้า" };
  refresh();
  return { ok: true, message: `ลบเล่ม ${data[0].number} แล้ว` };
}

// ---------- แอดมินใส่ข้อมูลหลายเล่มพร้อมกัน ----------

/**
 * บันทึกหลายเล่มของฉบับไทยเดียวกันในครั้งเดียว (เพิ่มเล่มใหม่ หรืออัปเดตเล่มเดิม)
 * ช่องที่เว้นว่างของเล่มที่มีอยู่แล้ว จะคงค่าเดิมไว้ ไม่ล้างเป็นค่าว่าง
 */
export async function addVolumeBatch(_prev: FormState, formData: FormData): Promise<FormState> {
  const denied = await adminError();
  if (denied) return { ok: false, message: denied };
  const values = valuesOf(formData);
  const get = reader(formData);

  const editionId = Number(get("editionId"));
  if (!Number.isInteger(editionId) || editionId <= 0) {
    return { ok: false, message: "กรุณาเลือกฉบับไทย", errors: { editionId: "กรุณาเลือก" }, values };
  }
  const { rows, errors } = parseVolumeBatch(get("lines") ?? "");
  if (errors.length) return { ok: false, message: `มี ${errors.length} บรรทัดที่ต้องแก้ก่อนบันทึก`, values };
  if (rows.length === 0) return { ok: false, message: "ยังไม่ได้ใส่ข้อมูลเล่ม", errors: { lines: "ว่าง" }, values };

  // ทุกเล่มต้องมีที่มา: ลิงก์ท้ายบรรทัดของเล่มนั้น หรือลิงก์รวมของชุด
  const sourceUrl = get("sourceUrl");
  if (sourceUrl && !isHttpUrl(sourceUrl)) {
    return { ok: false, message: "ลิงก์รวมไม่ถูกต้อง (ต้องขึ้นต้นด้วย https://)", errors: { sourceUrl: "ลิงก์ไม่ถูกต้อง" }, values };
  }
  if (!sourceUrl && rows.some((r) => !r.source_url)) {
    return { ok: false, message: "มีเล่มที่ยังไม่มีลิงก์ที่มา ใส่ลิงก์ท้ายบรรทัด หรือใส่ลิงก์รวมด้านล่าง", errors: { sourceUrl: "กรุณาใส่ลิงก์" }, values };
  }

  const supabase = await getServerSupabase();
  const existing = await supabase.from("volumes").select("number, release_date, price").eq("edition_id", editionId);
  if (existing.error) {
    console.error("[addVolumeBatch] read", existing.error.message);
    return { ok: false, message: "อ่านข้อมูลเล่มเดิมไม่สำเร็จ", values };
  }
  const old = new Map(existing.data.map((v) => [v.number, v]));
  const { error } = await supabase.from("volumes").upsert(
    rows.map((r) => ({
      edition_id: editionId,
      number: r.number,
      release_date: r.release_date ?? old.get(r.number)?.release_date ?? null,
      price: r.price ?? old.get(r.number)?.price ?? null,
      source_url: r.source_url ?? sourceUrl,
    })),
    { onConflict: "edition_id,number" },
  );
  if (error) {
    console.error("[addVolumeBatch]", error.code, error.message);
    return { ok: false, message: "บันทึกไม่สำเร็จ กรุณาลองใหม่", values };
  }

  const added = rows.filter((r) => !old.has(r.number)).length;
  revalidatePath("/admin");
  refresh();
  return { ok: true, message: `บันทึกแล้ว: เพิ่มใหม่ ${added} เล่ม อัปเดต ${rows.length - added} เล่ม` };
}
