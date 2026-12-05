"use client";

import { useRef } from "react";

/** เอียงเนื้อหาข้างในเล็กน้อยตามตำแหน่งเมาส์ ให้ชั้นหนังสือดูมีมิติ (ปิดเองเมื่อเครื่องตั้งค่าลดการเคลื่อนไหว) */
export function TiltStage({ children, className = "", maxDeg = 5 }: { children: React.ReactNode; className?: string; maxDeg?: number }) {
  const tilt = useRef<HTMLDivElement>(null);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = tilt.current;
    if (!el || e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--ry", `${(x * maxDeg).toFixed(2)}deg`);
    el.style.setProperty("--rx", `${(-y * maxDeg * 0.6).toFixed(2)}deg`);
  };
  const reset = () => {
    tilt.current?.style.setProperty("--ry", "0deg");
    tilt.current?.style.setProperty("--rx", "0deg");
  };

  return (
    <div className={`shelf-stage ${className}`} onPointerMove={onMove} onPointerLeave={reset}>
      <div ref={tilt} className="shelf-tilt">
        {children}
      </div>
    </div>
  );
}
