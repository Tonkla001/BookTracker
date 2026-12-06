"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import {
  deleteEdition,
  deleteVolume,
  updateEditionAniList,
  updateEditionAnnouncement,
  updateVolume,
  type FormState,
} from "@/app/submission-actions";
import { SubmitButton } from "./buttons";
import { toast } from "./toast";

export interface AdminVolume {
  id: number;
  number: number;
  release_date: string | null;
  price?: number | null;
  source_url?: string | null;
}

// whitespace-normal: ปุ่มอยู่ในช่องตารางที่ห้ามตัดบรรทัด ถ้าไม่ตั้งไว้ หัวข้อยาว ๆ ในหน้าต่างจะล้นออกด้านข้าง
const dialogClass =
  "m-auto w-[min(92vw,440px)] whitespace-normal rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 backdrop:bg-black/70 backdrop:backdrop-blur-sm";
const inputClass = "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-blue-500";

/** เรียก action แล้วขึ้น toast เมื่อสำเร็จ (เรียกในนี้ ไม่ใช่ใน useEffect เพราะลบเสร็จแถวนี้หายไปจากหน้าทันที) */
function withToast(fn: (prev: FormState, form: FormData) => Promise<FormState>) {
  return async (prev: FormState, form: FormData) => {
    const result = await fn(prev, form);
    if (result?.ok) toast(result.message);
    return result;
  };
}
const updateWithToast = withToast(updateVolume);
const deleteWithToast = withToast(deleteVolume);
const editionAniListWithToast = withToast(updateEditionAniList);
const deleteEditionWithToast = withToast(deleteEdition);
const editionAnnouncementWithToast = withToast(updateEditionAnnouncement);

/**
 * ปุ่มแก้ไข / ลบ เล่ม สำหรับแอดมิน อยู่ท้ายแถวในตารางเล่มของหน้าเรื่อง
 * owners = จำนวนผู้ใช้ที่ติ๊ก "มีแล้ว" เล่มนี้ (เตือนก่อนลบ) ฝั่งเซิร์ฟเวอร์เช็กสิทธิ์แอดมินอีกครั้งทุกครั้ง
 */
export function VolumeAdminControls({ volume, title, owners }: { volume: AdminVolume; title: string; owners: number }) {
  const editDialog = useRef<HTMLDialogElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const [editState, editAction] = useActionState(updateWithToast, null);
  const [deleteState, deleteAction] = useActionState(deleteWithToast, null);
  const ids = useId();

  // บันทึกสำเร็จแล้วปิดหน้าต่าง (ลบสำเร็จแถวนี้มักหายไปทั้งแถวอยู่แล้ว)
  useEffect(() => {
    if (editState?.ok) editDialog.current?.close();
  }, [editState]);
  useEffect(() => {
    if (deleteState?.ok) deleteDialog.current?.close();
  }, [deleteState]);
  const label = `${title} เล่ม ${volume.number}`;
  const value = (key: string, fallback: string) => (editState && !editState.ok ? (editState.values?.[key] ?? fallback) : fallback);
  const fieldError = (key: string) => (editState && !editState.ok ? editState.errors?.[key] : undefined);

  return (
    <span className="inline-flex gap-1">
      <button
        type="button"
        onClick={() => editDialog.current?.showModal()}
        aria-label={`แก้ไข ${label}`}
        className="rounded px-1.5 py-0.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-100"
      >
        แก้ไข
      </button>
      <button
        type="button"
        onClick={() => deleteDialog.current?.showModal()}
        aria-label={`ลบ ${label}`}
        className="rounded px-1.5 py-0.5 text-xs text-red-300/80 hover:bg-red-500/10 hover:text-red-300"
      >
        ลบ
      </button>

      <dialog ref={editDialog} aria-labelledby={`${ids}-edit`} className={dialogClass}>
        <form action={editAction} className="flex flex-col gap-3 text-left">
          <h2 id={`${ids}-edit`} className="text-lg font-bold">
            แก้ไข {label}
          </h2>
          <input type="hidden" name="id" value={volume.id} />
          <label className="flex flex-col gap-1 text-sm">
            วันวางขาย <span className="text-xs text-slate-400">เว้นว่าง = ยังไม่ประกาศวัน</span>
            <input type="date" name="releaseDate" defaultValue={value("releaseDate", volume.release_date ?? "")} className={inputClass} />
            {fieldError("releaseDate") && <span className="text-xs text-red-300">{fieldError("releaseDate")}</span>}
          </label>
          <label className="flex flex-col gap-1 text-sm">
            ราคา (บาท) <span className="text-xs text-slate-400">เว้นว่าง = ยังไม่รู้ราคา</span>
            <input
              type="number"
              name="price"
              min={0}
              step="0.01"
              defaultValue={value("price", volume.price?.toString() ?? "")}
              className={inputClass}
            />
            {fieldError("price") && <span className="text-xs text-red-300">{fieldError("price")}</span>}
          </label>
          <label className="flex flex-col gap-1 text-sm">
            ลิงก์ประกาศของสำนักพิมพ์
            <input type="url" name="sourceUrl" required defaultValue={value("sourceUrl", volume.source_url ?? "")} className={inputClass} />
            {fieldError("sourceUrl") && <span className="text-xs text-red-300">{fieldError("sourceUrl")}</span>}
          </label>
          {editState && !editState.ok && !editState.errors && (
            <p role="alert" className="rounded-lg bg-red-500/10 p-2 text-sm text-red-300">
              {editState.message}
            </p>
          )}
          <div className="mt-1 flex gap-2">
            <SubmitButton className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              บันทึก
            </SubmitButton>
            <button
              type="button"
              onClick={() => editDialog.current?.close()}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
            >
              ยกเลิก
            </button>
          </div>
        </form>
      </dialog>

      <dialog ref={deleteDialog} aria-labelledby={`${ids}-delete`} className={dialogClass}>
        <form action={deleteAction} className="flex flex-col gap-3 text-left">
          <h2 id={`${ids}-delete`} className="text-lg font-bold">
            ลบ{label}?
          </h2>
          <input type="hidden" name="id" value={volume.id} />
          <p className="text-sm text-slate-300">เล่มนี้จะหายจากหน้าเว็บ ปฏิทิน และรายการต้องซื้อ ลบแล้วกู้คืนไม่ได้</p>
          {owners > 0 && (
            <p className="rounded-lg bg-amber-500/10 p-2 text-sm text-amber-200">
              มีผู้ใช้ {owners} คนติ๊ก &quot;มีแล้ว&quot; เล่มนี้ไว้ ข้อมูลนั้นจะหายไปด้วย ถ้าแค่วันที่หรือราคาผิด ใช้ &quot;แก้ไข&quot; แทน
            </p>
          )}
          {deleteState && !deleteState.ok && (
            <p role="alert" className="rounded-lg bg-red-500/10 p-2 text-sm text-red-300">
              {deleteState.message}
            </p>
          )}
          <div className="mt-1 flex gap-2">
            <SubmitButton className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">
              ลบเล่ม {volume.number}
            </SubmitButton>
            <button
              type="button"
              onClick={() => deleteDialog.current?.close()}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
            >
              ยกเลิก
            </button>
          </div>
        </form>
      </dialog>
    </span>
  );
}

/**
 * ปุ่มแอดมินตั้ง AniList ของฉบับ อยู่ที่หัวของแต่ละฉบับในหน้าเรื่อง
 * ใช้เมื่อต้นฉบับของฉบับนี้เป็นคนละรายการกับของเรื่อง (เช่นมังงะกับนิยาย) จะได้ปกและจำนวนเล่มญี่ปุ่นที่ถูกต้อง
 */
export function EditionAniListControl({ editionId, anilistId, label }: { editionId: number; anilistId: number | null; label: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, action] = useActionState(editionAniListWithToast, null);
  const ids = useId();

  useEffect(() => {
    if (state?.ok) dialog.current?.close();
  }, [state]);
  const failed = state && !state.ok ? state : null;

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={`ตั้ง AniList ของ ${label}`}
        className="rounded-lg px-2 py-1.5 text-sm text-slate-400 hover:bg-slate-800 hover:text-slate-100"
      >
        AniList{anilistId ? ` ${anilistId}` : ""}
      </button>
      <dialog ref={dialog} aria-labelledby={`${ids}-title`} className={dialogClass}>
        <form action={action} className="flex flex-col gap-3 text-left">
          <h2 id={`${ids}-title`} className="text-lg font-bold">
            AniList ของ {label}
          </h2>
          <input type="hidden" name="editionId" value={editionId} />
          <label className="flex flex-col gap-1 text-sm">
            AniList ID
            <span className="text-xs text-slate-400">
              ตัวเลขท้ายลิงก์ anilist.co/manga/… ใส่เมื่อต้นฉบับของฉบับนี้ต่างจากของเรื่อง เว้นว่าง = ใช้ของเรื่อง
            </span>
            <input
              name="anilistId"
              inputMode="numeric"
              defaultValue={failed?.values?.anilistId ?? anilistId?.toString() ?? ""}
              aria-invalid={!!failed?.errors?.anilistId}
              className={inputClass}
            />
            {failed?.errors?.anilistId && <span className="text-xs text-red-300">{failed.errors.anilistId}</span>}
          </label>
          {failed && !failed.errors && (
            <p role="alert" className="rounded-lg bg-red-500/10 p-2 text-sm text-red-300">
              {failed.message}
            </p>
          )}
          <div className="mt-1 flex gap-2">
            <SubmitButton className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              บันทึก
            </SubmitButton>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
            >
              ยกเลิก
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

/**
 * ปุ่มแอดมินใส่วันที่สำนักพิมพ์ประกาศลิขสิทธิ์ฉบับนี้และลิงก์ประกาศ ฉบับที่มีวันประกาศจะขึ้นในหน้าลิขสิทธิ์ใหม่
 * ว่างทั้งคู่ = เอาออกจากหน้านั้น (ฝั่งเซิร์ฟเวอร์และฐานข้อมูลเช็กว่ามีวันที่ต้องมีลิงก์)
 */
export function EditionAnnouncementControl({
  editionId,
  announcedOn,
  announcementUrl,
  label,
  trigger,
}: {
  editionId: number;
  announcedOn: string | null;
  announcementUrl: string | null;
  label: string;
  /** ข้อความบนปุ่มเปิดหน้าต่าง (ค่าเริ่มต้นใช้ในหน้าเรื่อง) */
  trigger?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, action] = useActionState(editionAnnouncementWithToast, null);
  const ids = useId();

  useEffect(() => {
    if (state?.ok) dialog.current?.close();
  }, [state]);
  const failed = state && !state.ok ? state : null;

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={`ตั้งวันประกาศลิขสิทธิ์ของ ${label}`}
        className="rounded-lg px-2 py-1.5 text-sm text-slate-400 hover:bg-slate-800 hover:text-slate-100"
      >
        {trigger ?? (announcedOn ? "ประกาศ ✓" : "วันประกาศ")}
      </button>
      <dialog ref={dialog} aria-labelledby={`${ids}-title`} className={dialogClass}>
        <form action={action} className="flex flex-col gap-3 text-left">
          <h2 id={`${ids}-title`} className="text-lg font-bold">
            วันประกาศลิขสิทธิ์ของ {label}
          </h2>
          <p className="text-xs text-slate-400">
            ใช้โพสต์ประกาศลิขสิทธิ์ของสำนักพิมพ์ (ไม่ใช่ประกาศหนังสือออกประจำเดือน) ถ้าไม่มี ใช้โพสต์แรกที่บอกว่าจะออกเรื่องนี้ เช่น &quot;เล่ม 1 NEW!!&quot;
          </p>
          <input type="hidden" name="editionId" value={editionId} />
          <label className="flex flex-col gap-1 text-sm">
            วันที่ประกาศลิขสิทธิ์
            <input
              name="announcedOn"
              type="date"
              defaultValue={failed?.values?.announcedOn ?? announcedOn ?? ""}
              aria-invalid={!!failed?.errors?.announcedOn}
              className={inputClass}
            />
            {failed?.errors?.announcedOn && <span className="text-xs text-red-300">{failed.errors.announcedOn}</span>}
          </label>
          <label className="flex flex-col gap-1 text-sm">
            ลิงก์ประกาศลิขสิทธิ์
            <input
              name="announcementUrl"
              type="url"
              inputMode="url"
              placeholder="https://"
              defaultValue={failed?.values?.announcementUrl ?? announcementUrl ?? ""}
              aria-invalid={!!failed?.errors?.announcementUrl}
              className={inputClass}
            />
            {failed?.errors?.announcementUrl && <span className="text-xs text-red-300">{failed.errors.announcementUrl}</span>}
          </label>
          {failed && !failed.errors && (
            <p role="alert" className="rounded-lg bg-red-500/10 p-2 text-sm text-red-300">
              {failed.message}
            </p>
          )}
          <div className="mt-1 flex gap-2">
            <SubmitButton className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              บันทึก
            </SubmitButton>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
            >
              ยกเลิก
            </button>
          </div>
          {announcedOn && (
            // ล้างวันประกาศและลิงก์ ฉบับยังอยู่บนเว็บตามเดิม (ลบทั้งฉบับใช้ปุ่ม "ลบฉบับ" ในหน้าเรื่อง)
            <SubmitButton
              name="clear"
              value="1"
              className="rounded-lg px-4 py-2 text-sm text-red-300 hover:bg-red-500/10"
            >
              เอาออกจากหน้าลิขสิทธิ์ใหม่
            </SubmitButton>
          )}
        </form>
      </dialog>
    </>
  );
}

/**
 * ปุ่มแอดมินลบทั้งฉบับ อยู่ที่หัวของแต่ละฉบับในหน้าเรื่อง (เช่นฉบับที่เพิ่มซ้ำ)
 * ฉบับที่ยังไม่มีเล่มลบได้เลย ฉบับที่มีเล่มแล้วต้องพิมพ์ "ลบฉบับ" ก่อน (ฝั่งเซิร์ฟเวอร์เช็กซ้ำอีกชั้น)
 * owned = จำนวนครั้งที่ผู้ใช้ติ๊ก "มีแล้ว" ในฉบับนี้รวมทุกเล่ม
 */
export function EditionDeleteControl({ editionId, label, volumes, owned }: { editionId: number; label: string; volumes: number; owned: number }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, action] = useActionState(deleteEditionWithToast, null);
  const [typed, setTyped] = useState("");
  const ids = useId();

  useEffect(() => {
    if (state?.ok) dialog.current?.close();
  }, [state]);
  const needsConfirm = volumes > 0;

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={`ลบฉบับ ${label}`}
        className="rounded-lg px-2 py-1.5 text-sm text-red-300/80 hover:bg-red-500/10 hover:text-red-300"
      >
        ลบฉบับ
      </button>
      <dialog ref={dialog} aria-labelledby={`${ids}-title`} className={dialogClass} onClose={() => setTyped("")}>
        <form action={action} className="flex flex-col gap-3 text-left">
          <h2 id={`${ids}-title`} className="text-lg font-bold">
            ลบฉบับ {label}?
          </h2>
          <input type="hidden" name="editionId" value={editionId} />
          {needsConfirm ? (
            <>
              <p className="text-sm text-slate-300">
                ฉบับนี้มี {volumes} เล่ม ข้อมูลเล่มทั้งหมด การติดตามของผู้ใช้ และคำขอที่ส่งมาของฉบับนี้จะถูกลบด้วย ลบแล้วกู้คืนไม่ได้
              </p>
              {owned > 0 && (
                <p className="rounded-lg bg-amber-500/10 p-2 text-sm text-amber-200">
                  ผู้ใช้ติ๊ก &quot;มีแล้ว&quot; ในฉบับนี้รวม {owned} เล่ม ข้อมูลนั้นจะหายไปด้วย
                </p>
              )}
              <label className="flex flex-col gap-1 text-sm">
                พิมพ์ &quot;ลบฉบับ&quot; เพื่อยืนยัน
                <input name="confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className={inputClass} />
              </label>
            </>
          ) : (
            <p className="text-sm text-slate-300">ฉบับนี้ยังไม่มีเล่ม ลบแล้วการติดตามของผู้ใช้ที่ติดตามฉบับนี้ไว้จะหายไปด้วย และกู้คืนไม่ได้</p>
          )}
          {state && !state.ok && (
            <p role="alert" className="rounded-lg bg-red-500/10 p-2 text-sm text-red-300">
              {state.message}
            </p>
          )}
          <div className="mt-1 flex gap-2">
            <SubmitButton
              disabled={needsConfirm && typed.trim() !== "ลบฉบับ"}
              className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              ลบฉบับนี้
            </SubmitButton>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
            >
              ยกเลิก
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
