"use client";

import { useRef, useState } from "react";
import { Icon } from "./icons";
import { toast } from "./toast";

/** ปุ่มเปิดการ์ดสรุปชั้นหนังสือ ดูตัวอย่าง ดาวน์โหลด หรือแชร์ผ่านเมนูแชร์ของมือถือ */
export function ShareCardButton() {
  const dialog = useRef<HTMLDialogElement>(null);
  // เปลี่ยน src ทุกครั้งที่เปิด จะได้รูปที่ตรงกับชั้นหนังสือล่าสุด
  const [src, setSrc] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);

  const open = () => {
    setLoaded(false);
    setSrc(`/shelf/card?t=${Date.now()}`);
    dialog.current?.showModal();
  };

  const share = async () => {
    if (!src) return;
    setBusy(true);
    try {
      const blob = await (await fetch(src)).blob();
      const file = new File([blob], "nextvol-shelf.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "ชั้นหนังสือของฉันบน NextVol" });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "nextvol-shelf.png";
        a.click();
        URL.revokeObjectURL(a.href);
        toast("บันทึกรูปแล้ว");
      }
    } catch (e) {
      // ผู้ใช้กดยกเลิกเมนูแชร์ ไม่ต้องแจ้งอะไร
      if (!(e instanceof DOMException && e.name === "AbortError")) toast("สร้างรูปไม่สำเร็จ ลองใหม่อีกครั้ง", "info");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={open}
        className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-blue-900/40 transition hover:brightness-110"
      >
        <Icon name="share" className="h-4 w-4" />
        การ์ดสรุปของฉัน
      </button>
      <dialog
        ref={dialog}
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
        className="m-auto w-[min(92vw,420px)] rounded-2xl border border-slate-700 bg-slate-900 p-4 text-slate-100 backdrop:bg-black/70 backdrop:backdrop-blur-sm"
      >
        <div className="flex flex-col gap-3">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[calc(70dvh*0.8)] overflow-hidden rounded-xl">
            {!loaded && <div className="skeleton absolute inset-0" />}
            {src && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={src}
                alt="การ์ดสรุปชั้นหนังสือ"
                onLoad={() => setLoaded(true)}
                className={`h-full w-full transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
              />
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={share}
              disabled={!loaded || busy}
              className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "กำลังเตรียมรูป…" : "แชร์ / บันทึกรูป"}
            </button>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
            >
              ปิด
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
