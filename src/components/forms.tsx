"use client";

import { useActionState, useState } from "react";
import { addEdition, submitVolume, type FormState } from "@/app/submission-actions";
import { SubmitButton } from "./buttons";

const input =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 aria-[invalid=true]:border-red-500";
const primary = "rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-700";

function Field({
  label,
  name,
  hint,
  error,
  children,
}: {
  label: string;
  name: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? <p className="text-xs text-red-400">{error}</p> : hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

/** ซ่อนข้อความผลลัพธ์ (เช่น "ส่งข้อมูลแล้ว") เมื่อผู้ใช้เริ่มแก้ฟอร์มรอบใหม่ แล้วแสดงอีกครั้งเมื่อส่งรอบถัดไป */
function useStatus(state: FormState) {
  const [last, setLast] = useState(state);
  const [hidden, setHidden] = useState(false);
  if (state !== last) {
    setLast(state);
    setHidden(false);
  }
  return { visible: hidden ? null : state, hide: () => setHidden(true) };
}

function Status({ state }: { state: FormState }) {
  if (!state) return null;
  return (
    <p role="status" className={`rounded-lg p-3 text-sm ${state.ok ? "bg-emerald-500/10 text-emerald-300" : "bg-red-500/10 text-red-300"}`}>
      {state.message}
    </p>
  );
}

export interface EditionOption {
  id: number;
  label: string;
  /** เลขเล่มถัดจากเล่มล่าสุดที่มีในระบบ ใช้เติมให้อัตโนมัติ */
  nextNumber: number;
}

/** ฟอร์มผู้ใช้: แจ้งเล่มใหม่ หรือแก้วันวางขาย/ราคา พร้อมลิงก์ประกาศต้นทาง */
export function VolumeSubmitForm({ editions, defaultEditionId }: { editions: EditionOption[]; defaultEditionId?: number }) {
  const [state, action] = useActionState<FormState, FormData>(submitVolume, null);
  const status = useStatus(state);
  const initial = editions.find((e) => e.id === defaultEditionId);
  const [number, setNumber] = useState(initial ? String(initial.nextNumber) : "");
  const err = state?.errors ?? {};
  const v: Record<string, string> = state?.ok ? {} : (state?.values ?? {});

  return (
    <form action={action} onChange={status.hide} className="flex flex-col gap-4">
      <Field label="เรื่อง / สำนักพิมพ์" name="editionId" error={err.editionId}>
        <select
          id="editionId"
          name="editionId"
          defaultValue={v.editionId ?? initial?.id ?? ""}
          aria-invalid={!!err.editionId}
          className={input}
          onChange={(e) => {
            const picked = editions.find((x) => x.id === Number(e.target.value));
            if (picked) setNumber(String(picked.nextNumber));
          }}
        >
          <option value="" disabled>
            เลือกเรื่อง
          </option>
          {editions.map((e) => (
            <option key={e.id} value={e.id}>
              {e.label}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="เล่มที่" name="volumeNumber" error={err.volumeNumber}>
          <input
            id="volumeNumber"
            name="volumeNumber"
            type="number"
            min={1}
            max={999}
            required
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            aria-invalid={!!err.volumeNumber}
            className={input}
          />
        </Field>
        <Field label="วันวางขาย" name="releaseDate" hint="เว้นว่างได้ถ้ายังไม่ประกาศ" error={err.releaseDate}>
          <input id="releaseDate" name="releaseDate" type="date" defaultValue={v.releaseDate} aria-invalid={!!err.releaseDate} className={input} />
        </Field>
        <Field label="ราคา (บาท)" name="price" error={err.price}>
          <input id="price" name="price" type="number" defaultValue={v.price} min={0} step="1" inputMode="numeric" aria-invalid={!!err.price} className={input} />
        </Field>
      </div>

      <Field
        label="ลิงก์ประกาศของสำนักพิมพ์"
        name="sourceUrl"
        hint="เช่นโพสต์ Facebook หรือหน้าเว็บของสำนักพิมพ์ แอดมินจะเปิดตรวจก่อนอนุมัติ"
        error={err.sourceUrl}
      >
        <input
          id="sourceUrl"
          name="sourceUrl"
          type="url"
          required
          placeholder="https://"
          defaultValue={v.sourceUrl}
          aria-invalid={!!err.sourceUrl}
          className={input}
        />
      </Field>

      <Field label="หมายเหตุถึงแอดมิน (ถ้ามี)" name="note" error={err.note}>
        <textarea id="note" name="note" rows={2} defaultValue={v.note} maxLength={500} className={input} />
      </Field>

      <SubmitButton className={primary}>ส่งข้อมูล</SubmitButton>
      <Status state={status.visible} />
    </form>
  );
}

/** ฟอร์มแอดมิน: เพิ่มฉบับแปลไทย (เลือกเรื่อง/สำนักพิมพ์ที่มี หรือเพิ่มใหม่ในฟอร์มเดียว) */
export function AddEditionForm({
  series,
  publishers,
}: {
  series: { id: number; title_th: string }[];
  publishers: { id: number; name: string }[];
}) {
  const [state, action] = useActionState<FormState, FormData>(addEdition, null);
  const status = useStatus(state);
  const [seriesChoice, setSeriesChoice] = useState("new");
  const [publisherChoice, setPublisherChoice] = useState(publishers.length ? String(publishers[0].id) : "new");
  const err = state?.errors ?? {};
  const v: Record<string, string> = state?.ok ? {} : (state?.values ?? {});

  return (
    <form action={action} onChange={status.hide} className="flex flex-col gap-4">
      <Field label="เรื่อง" name="seriesId">
        <select id="seriesId" name="seriesId" value={seriesChoice} onChange={(e) => setSeriesChoice(e.target.value)} className={input}>
          <option value="new">+ เพิ่มเรื่องใหม่</option>
          {series.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title_th}
            </option>
          ))}
        </select>
      </Field>

      {seriesChoice === "new" && (
        <div className="grid gap-4 rounded-lg border border-slate-800 p-4 sm:grid-cols-2">
          <Field label="ชื่อภาษาไทย" name="titleTh" error={err.titleTh}>
            <input id="titleTh" name="titleTh" defaultValue={v.titleTh} aria-invalid={!!err.titleTh} className={input} />
          </Field>
          <Field label="ชื่อภาษาอังกฤษ" name="titleEn">
            <input id="titleEn" name="titleEn" defaultValue={v.titleEn} className={input} />
          </Field>
          <Field label="AniList ID" name="anilistId" hint="ตัวเลขท้ายลิงก์ anilist.co/manga/… ใช้ดึงปกและข้อมูลต้นฉบับ" error={err.anilistId}>
            <input id="anilistId" name="anilistId" defaultValue={v.anilistId} inputMode="numeric" aria-invalid={!!err.anilistId} className={input} />
          </Field>
          <Field label="slug (ลิงก์หน้าเรื่อง)" name="slug" hint="เว้นว่างได้ จะสร้างจากชื่ออังกฤษ" error={err.slug}>
            <input id="slug" name="slug" defaultValue={v.slug} placeholder="เช่น spy-x-family" aria-invalid={!!err.slug} className={input} />
          </Field>
        </div>
      )}

      <Field label="สำนักพิมพ์" name="publisherId">
        <select
          id="publisherId"
          name="publisherId"
          value={publisherChoice}
          onChange={(e) => setPublisherChoice(e.target.value)}
          className={input}
        >
          {publishers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
          <option value="new">+ เพิ่มสำนักพิมพ์ใหม่</option>
        </select>
      </Field>
      {publisherChoice === "new" && (
        <Field label="ชื่อสำนักพิมพ์ใหม่" name="newPublisher" error={err.newPublisher}>
          <input id="newPublisher" name="newPublisher" defaultValue={v.newPublisher} aria-invalid={!!err.newPublisher} className={input} />
        </Field>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="ประเภท" name="format" error={err.format}>
          <select id="format" name="format" defaultValue={v.format ?? "manga"} className={input}>
            <option value="manga">มังงะ</option>
            <option value="ln">ไลท์โนเวล</option>
          </select>
        </Field>
        <Field label="สถานะ" name="status">
          <select id="status" name="status" defaultValue={v.status ?? "ongoing"} className={input}>
            <option value="ongoing">กำลังออก</option>
            <option value="completed">จบแล้ว</option>
            <option value="hiatus">พักการตีพิมพ์</option>
            <option value="cancelled">ยกเลิก</option>
          </select>
        </Field>
      </div>

      <SubmitButton className={primary}>เพิ่มฉบับไทย</SubmitButton>
      <Status state={status.visible} />
    </form>
  );
}
