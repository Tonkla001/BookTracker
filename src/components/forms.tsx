"use client";

import { useActionState, useMemo, useState } from "react";
import { addEdition, addVolumeBatch, submitVolume, type FormState } from "@/app/submission-actions";
import { baht, thaiDate } from "@/lib/format";
import { compressRanges } from "@/lib/shelf";
import { isHttpUrl, parseVolumeBatch } from "@/lib/validate";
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
      {error ? <p className="text-xs text-red-400">{error}</p> : hint && <p className="text-xs text-slate-400">{hint}</p>}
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
  /** เล่มที่มีในระบบแล้ว ใช้บอกผู้ส่งว่ากำลังแจ้งเล่มใหม่ หรือแก้ข้อมูลเล่มเดิม */
  volumes: { number: number; release_date: string | null; price: number | null }[];
}

/** คำค้นตรงกับชื่อในรายการไหม ทุกคำที่คั่นด้วยช่องว่างต้องมีในชื่อ (ไม่สนตัวพิมพ์เล็กใหญ่) เช่น "หมอยา ไลท์" */
function matches(label: string, query: string): boolean {
  const text = label.toLowerCase();
  return query.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

/** ฟอร์มผู้ใช้: แจ้งเล่มใหม่ หรือแก้วันวางขาย/ราคา พร้อมลิงก์ประกาศต้นทาง */
export function VolumeSubmitForm({ editions, defaultEditionId }: { editions: EditionOption[]; defaultEditionId?: number }) {
  const [state, action] = useActionState<FormState, FormData>(submitVolume, null);
  const status = useStatus(state);
  const initial = editions.find((e) => e.id === defaultEditionId);
  const [editionId, setEditionId] = useState(initial ? String(initial.id) : "");
  const [number, setNumber] = useState(initial ? String(initial.nextNumber) : "");
  const [query, setQuery] = useState("");
  const err = state?.errors ?? {};
  // ส่งสำเร็จ: เซิร์ฟเวอร์ส่งเรื่องกับลิงก์กลับมาให้ (ช่องอื่นล้าง) ส่งไม่ผ่าน: ได้ทุกช่องกลับมา
  const v: Record<string, string> = state?.values ?? {};

  // ส่งเล่มหนึ่งสำเร็จ ขยับไปเล่มถัดไปให้ทันที จะได้ส่งต่อจากประกาศเดียวกันได้เร็ว
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state?.ok && number) setNumber(String(Number(number) + 1));
  }

  const picked = editions.find((e) => String(e.id) === editionId);
  const shown = query ? editions.filter((e) => matches(e.label, query) || String(e.id) === editionId) : editions;
  const existing = picked?.volumes.find((x) => x.number === Number(number));

  const pick = (id: string) => {
    setEditionId(id);
    const e = editions.find((x) => String(x.id) === id);
    if (e) setNumber(String(e.nextNumber));
  };

  return (
    <form action={action} onChange={status.hide} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Field label="เรื่อง / สำนักพิมพ์" name="editionId" error={err.editionId}>
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              // พิมพ์จนเหลือเรื่องเดียว เลือกให้เลย
              const hits = editions.filter((x) => matches(x.label, e.target.value));
              if (e.target.value && hits.length === 1 && String(hits[0].id) !== editionId) pick(String(hits[0].id));
            }}
            placeholder="พิมพ์ชื่อเรื่องเพื่อกรองรายการ"
            aria-label="กรองรายการเรื่อง"
            aria-controls="editionId"
            className={input}
          />
          <select
            id="editionId"
            name="editionId"
            value={editionId}
            onChange={(e) => pick(e.target.value)}
            aria-invalid={!!err.editionId}
            className={input}
          >
            <option value="" disabled>
              {shown.length ? `เลือกเรื่อง (${shown.length} รายการ)` : "ไม่พบเรื่องที่ค้น"}
            </option>
            {shown.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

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
            aria-describedby="volume-current"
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

      {/* บอกว่ากำลังแจ้งเล่มใหม่ หรือแก้ข้อมูลเล่มที่มีอยู่ จะได้ไม่ส่งซ้ำโดยไม่ตั้งใจ */}
      <p id="volume-current" aria-live="polite" className="-mt-2 text-sm text-slate-400">
        {!picked || !number ? null : existing ? (
          <>
            เล่ม {number} มีในระบบแล้ว: <span className="text-slate-200">{thaiDate(existing.release_date)}</span> ·{" "}
            <span className="text-slate-200">{baht(existing.price)}</span> ส่งเพื่อแก้ข้อมูลได้ ช่องที่เว้นว่างจะคงค่าเดิม
          </>
        ) : (
          <>เล่ม {number} ยังไม่มีในระบบ จะเป็นการแจ้งเล่มใหม่</>
        )}
      </p>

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
        <textarea id="note" name="note" rows={2} defaultValue={state?.ok ? undefined : v.note} maxLength={500} className={input} />
      </Field>

      <SubmitButton className={primary}>ส่งข้อมูล</SubmitButton>
      <Status state={status.visible} />
      {state?.ok && <p className="-mt-2 text-xs text-slate-400">เรื่องกับลิงก์ประกาศยังอยู่ และเลื่อนไปเล่มถัดไปแล้ว ใส่วันที่/ราคาแล้วส่งต่อได้เลย</p>}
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

      <Field
        label="AniList ID ของฉบับนี้ (ไม่บังคับ)"
        name="editionAnilistId"
        hint="ใส่เมื่อต้นฉบับของฉบับนี้เป็นคนละรายการกับของเรื่อง เช่นเรื่องผูกกับนิยาย แต่ฉบับนี้เป็นมังงะ จะได้จำนวนเล่มญี่ปุ่นของมังงะ"
        error={err.editionAnilistId}
      >
        <input
          id="editionAnilistId"
          name="editionAnilistId"
          defaultValue={v.editionAnilistId}
          inputMode="numeric"
          aria-invalid={!!err.editionAnilistId}
          className={input}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="วันที่ประกาศลิขสิทธิ์ (ไม่บังคับ)"
          name="announcedOn"
          hint="ใช้โพสต์ประกาศลิขสิทธิ์ ถ้าไม่มี ใช้โพสต์แรกที่บอกว่าจะออกเรื่องนี้ (เล่ม 1 NEW!!) ใส่แล้วขึ้นหน้าลิขสิทธิ์ใหม่ ต้องมีลิงก์ด้วย"
          error={err.announcedOn}
        >
          <input
            id="announcedOn"
            name="announcedOn"
            type="date"
            defaultValue={v.announcedOn}
            aria-invalid={!!err.announcedOn}
            className={input}
          />
        </Field>
        <Field label="ลิงก์ประกาศลิขสิทธิ์" name="announcementUrl" error={err.announcementUrl}>
          <input
            id="announcementUrl"
            name="announcementUrl"
            type="url"
            inputMode="url"
            placeholder="https://"
            defaultValue={v.announcementUrl}
            aria-invalid={!!err.announcementUrl}
            className={input}
          />
        </Field>
      </div>

      <SubmitButton className={primary}>เพิ่มฉบับไทย</SubmitButton>
      <Status state={status.visible} />
    </form>
  );
}

// ---------- แอดมิน: ใส่ข้อมูลหลายเล่มพร้อมกัน ----------

export interface BatchEditionOption {
  id: number;
  label: string;
  volumes: { number: number; release_date: string | null; price: number | null }[];
}

const BATCH_EXAMPLE = "1 19-11-2021 275 https://...\n2, 15/03/2567, 245\n3, 15 ธ.ค. 2569, 265";

/**
 * วางตารางเล่มจาก Google Sheets (หรือพิมพ์เอง บรรทัดละเล่ม) แล้วดูตัวอย่างก่อนบันทึก
 * ตัวอย่างคำนวณในเบราว์เซอร์ด้วยฟังก์ชันเดียวกับที่เซิร์ฟเวอร์ใช้ตรวจตอนบันทึก
 */
export function VolumeBatchForm({ editions, defaultEditionId }: { editions: BatchEditionOption[]; defaultEditionId?: number }) {
  const [state, action] = useActionState<FormState, FormData>(addVolumeBatch, null);
  const status = useStatus(state);
  const [editionId, setEditionId] = useState(
    defaultEditionId && editions.some((e) => e.id === defaultEditionId) ? String(defaultEditionId) : "",
  );
  const [lines, setLines] = useState("");
  const [sharedUrl, setSharedUrl] = useState("");
  // บันทึกสำเร็จแล้วล้างช่องข้อมูลเล่ม (เก็บฉบับที่เลือกกับลิงก์ไว้ เผื่อใส่ต่อ)
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state?.ok) setLines("");
  }

  const edition = editions.find((e) => String(e.id) === editionId);
  const old = useMemo(() => new Map((edition?.volumes ?? []).map((v) => [v.number, v])), [edition]);
  const parsed = useMemo(() => parseVolumeBatch(lines), [lines]);
  const err = state?.errors ?? {};
  const sharedOk = isHttpUrl(sharedUrl.trim());
  const missingLink = parsed.rows.some((r) => !r.source_url) && !sharedOk;
  // บอกเหตุผลที่ยังกดบันทึกไม่ได้ (ปุ่มที่กดไม่ได้เฉย ๆ ทำให้งงว่าเกิดอะไรขึ้น)
  const blocker = !edition
    ? "เลือกฉบับไทยด้านบนก่อน"
    : parsed.errors.length
      ? "แก้บรรทัดที่ขึ้นสีแดงก่อน"
      : missingLink
        ? "ใส่ลิงก์ท้ายบรรทัด หรือใส่ลิงก์รวม"
        : null;
  const canSave = parsed.rows.length > 0 && !blocker;

  return (
    <form action={action} onChange={status.hide} className="flex flex-col gap-4">
      <Field label="ฉบับไทย" name="batchEditionId" error={err.editionId}>
        <select
          id="batchEditionId"
          name="editionId"
          value={editionId}
          onChange={(e) => setEditionId(e.target.value)}
          className={input}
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
      {edition && (
        <p className="-mt-2 text-xs text-slate-400">
          {edition.volumes.length ? `มีในระบบแล้ว: เล่ม ${compressRanges(edition.volumes.map((x) => x.number))}` : "ยังไม่มีเล่มในระบบ"}
        </p>
      )}

      <Field
        label="ข้อมูลเล่ม (บรรทัดละเล่ม: เล่มที่, วันวางขาย, ราคา, ลิงก์ที่มา)"
        name="lines"
        hint="คั่นด้วยเว้นวรรค จุลภาค หรือก๊อปจาก Google Sheets มาวางได้เลย วันที่ใช้ได้ทั้ง 15/03/2567, 2024-03-15 และ 15 มี.ค. 2567 · ช่องที่เว้นว่างของเล่มเดิมจะคงค่าเดิมไว้ · ลิงก์ท้ายบรรทัดไม่ใส่ก็ได้ ถ้าใส่ลิงก์รวมด้านล่าง"
      >
        <textarea
          id="lines"
          name="lines"
          rows={6}
          value={lines}
          onChange={(e) => setLines(e.target.value)}
          placeholder={BATCH_EXAMPLE}
          className={`${input} font-mono text-sm`}
        />
      </Field>

      <Field
        label="ลิงก์รวม"
        name="batchSourceUrl"
        hint="ใช้เป็น &quot;ที่มา&quot; ของบรรทัดที่ไม่ได้ใส่ลิงก์เอง ถ้าทุกบรรทัดมีลิงก์แล้วเว้นว่างได้"
        error={err.sourceUrl}
      >
        <input
          id="batchSourceUrl"
          name="sourceUrl"
          type="url"
          value={sharedUrl}
          onChange={(e) => setSharedUrl(e.target.value)}
          placeholder="https://..."
          aria-invalid={!!err.sourceUrl}
          className={input}
        />
      </Field>

      {parsed.errors.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-lg bg-red-500/10 p-3 text-sm text-red-300">
          {parsed.errors.map((e) => (
            <li key={`${e.line}-${e.message}`}>
              {e.line > 0 && <span className="font-medium">บรรทัด {e.line}: </span>}
              {e.message}
              {e.text && <span className="ml-2 font-mono text-xs text-red-400/70">{e.text}</span>}
            </li>
          ))}
        </ul>
      )}

      {parsed.rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-800">
          <table className="w-full text-sm">
            <thead className="bg-slate-800/50 text-left text-xs text-slate-400">
              <tr>
                <th className="px-3 py-2">เล่ม</th>
                <th className="px-3 py-2">วันวางขาย</th>
                <th className="px-3 py-2">ราคา</th>
                <th className="px-3 py-2">ที่มา</th>
                <th className="px-3 py-2">ผล</th>
              </tr>
            </thead>
            <tbody>
              {parsed.rows.map((r) => {
                const prev = old.get(r.number);
                const date = r.release_date ?? prev?.release_date ?? null;
                const price = r.price ?? prev?.price ?? null;
                const changed = prev && (date !== prev.release_date || price !== prev.price);
                return (
                  <tr key={r.number} className="border-t border-slate-800">
                    <td className="px-3 py-1.5 font-medium">{r.number}</td>
                    <td className="px-3 py-1.5">
                      {changed && date !== prev.release_date && (
                        <span className="mr-2 text-slate-400 line-through">{thaiDate(prev.release_date)}</span>
                      )}
                      {thaiDate(date)}
                    </td>
                    <td className="px-3 py-1.5">
                      {changed && price !== prev.price && <span className="mr-2 text-slate-400 line-through">{baht(prev.price)}</span>}
                      {baht(price)}
                    </td>
                    <td className="max-w-48 truncate px-3 py-1.5 text-xs">
                      {r.source_url ? (
                        <a href={r.source_url} target="_blank" rel="noreferrer" className="text-sky-400 hover:underline">
                          {linkLabel(r.source_url)}
                        </a>
                      ) : sharedOk ? (
                        <span className="text-slate-400">ลิงก์รวม</span>
                      ) : (
                        <span className="text-red-400">ยังไม่มีลิงก์</span>
                      )}
                    </td>
                    <td className="px-3 py-1.5 text-xs">
                      {!edition ? (
                        "-"
                      ) : !prev ? (
                        <span className="text-emerald-400">เพิ่มใหม่</span>
                      ) : changed ? (
                        <span className="text-amber-300">อัปเดต</span>
                      ) : (
                        <span className="text-slate-400">ไม่เปลี่ยน</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <SubmitButton disabled={!canSave} className={primary}>
        {parsed.rows.length ? `บันทึก ${parsed.rows.length} เล่ม` : "บันทึก"}
      </SubmitButton>
      {parsed.rows.length > 0 && blocker && <p className="-mt-2 text-center text-sm text-amber-300">{blocker}</p>}
      <Status state={status.visible} />
    </form>
  );
}

/** ย่อลิงก์ให้สั้นพอใส่ในตาราง เช่น https://www.example.com/books/vol-1 → example.com/books/vol-1 */
function linkLabel(url: string): string {
  try {
    const u = new URL(url);
    const last = u.pathname.split("/").filter(Boolean).at(-1);
    return `${u.hostname.replace(/^www\./, "")}${last ? `/${last}` : ""}`;
  } catch {
    return url;
  }
}
