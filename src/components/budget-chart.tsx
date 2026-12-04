import type { MonthBudget } from "@/lib/buylist";
import { baht } from "@/lib/format";

function monthLabel(month: string, opts: Intl.DateTimeFormatOptions) {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString("th-TH", { ...opts, timeZone: "UTC" });
}

/** ปัดค่าสูงสุดขึ้นเป็นเลขกลม ๆ ให้เส้นอ้างอิงอ่านง่าย */
function niceMax(max: number) {
  const step = max <= 500 ? 100 : max <= 2000 ? 500 : 1000;
  return Math.max(step, Math.ceil(max / step) * step);
}

const PLOT = 160; // ความสูงพื้นที่กราฟ (px)

/**
 * กราฟแท่งงบที่ต้องเตรียมรายเดือน (ชุดข้อมูลเดียว สีเดียว ไม่ต้องมีคำอธิบายสี)
 * ชี้หรือกด Tab ที่แท่งเพื่อดูรายละเอียด และมีตารางซ่อนไว้ให้โปรแกรมอ่านหน้าจอ
 */
export function BudgetChart({ months }: { months: MonthBudget[] }) {
  const grand = months.reduce((s, m) => s + m.total, 0);
  const count = months.reduce((s, m) => s + m.count, 0);
  const top = niceMax(Math.max(...months.map((m) => m.total)));
  const peak = months.reduce((best, m) => (m.total > best.total ? m : best), months[0]);

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">งบที่ต้องเตรียม {months.length} เดือนข้างหน้า</h2>
        <p className="text-sm text-slate-400">
          รวม <span className="font-semibold text-slate-100">{baht(grand)}</span> · {count} เล่ม
        </p>
      </div>

      {count === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-400">
          เรื่องที่ติดตามยังไม่มีเล่มที่ประกาศวันวางขายใน {months.length} เดือนข้างหน้า
        </p>
      ) : (
        <>
          <div className="relative" aria-hidden="true">
            {/* เส้นอ้างอิงจาง ๆ ที่ครึ่งหนึ่งและค่าสูงสุด */}
            {[1, 0.5].map((f) => (
              <div
                key={f}
                className="absolute inset-x-0 flex items-center gap-2 text-[10px] text-slate-500"
                style={{ bottom: 24 + PLOT * f - 6 }}
              >
                <span className="w-10 text-right tabular-nums">{(top * f).toLocaleString("th-TH")}</span>
                <span className="h-px flex-1 border-t border-dashed border-slate-800" />
              </div>
            ))}
            <div className="ml-12 flex items-end gap-0.5" style={{ height: PLOT + 24 }}>
              {months.map((m, i) => {
                const h = m.total ? Math.max(4, Math.round((m.total / top) * PLOT)) : 0;
                return (
                  <div key={m.month} className="group relative flex h-full flex-1 flex-col items-center justify-end">
                    {m === peak && m.total > 0 && (
                      <span className="mb-1 text-[11px] font-semibold tabular-nums text-slate-200">{baht(m.total)}</span>
                    )}
                    {m.count > 0 ? (
                      <div
                        tabIndex={0}
                        className="w-full max-w-10 origin-bottom animate-grow-y cursor-default rounded-t-[4px] bg-blue-500 outline-none transition-colors hover:bg-blue-400 focus-visible:bg-blue-400 focus-visible:ring-2 focus-visible:ring-blue-300"
                        style={{ height: h || 4, animationDelay: `${i * 70}ms` }}
                      />
                    ) : (
                      <div className="h-px w-full max-w-10 bg-slate-700" />
                    )}
                    <span className="mt-1.5 h-[18px] text-xs text-slate-400">{monthLabel(m.month, { month: "short" })}</span>

                    {m.count > 0 && (
                      <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden w-56 -translate-x-1/2 rounded-xl border border-slate-700 bg-slate-950/95 p-3 text-xs shadow-2xl group-focus-within:block group-hover:block">
                        <div className="font-semibold text-slate-100">{monthLabel(m.month, { month: "long", year: "numeric" })}</div>
                        <div className="mt-0.5 text-slate-300">
                          {baht(m.total)} · {m.count} เล่ม
                        </div>
                        <ul className="mt-2 flex flex-col gap-0.5 text-slate-400">
                          {m.items.slice(0, 5).map((t, j) => (
                            <li key={j} className="truncate">
                              {t}
                            </li>
                          ))}
                          {m.items.length > 5 && <li>และอีก {m.items.length - 5} เล่ม</li>}
                        </ul>
                        {m.unknownPrice > 0 && <div className="mt-2 text-slate-500">* ยังไม่รู้ราคา {m.unknownPrice} เล่ม</div>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <table className="sr-only">
            <caption>งบที่ต้องเตรียมรายเดือน</caption>
            <thead>
              <tr>
                <th>เดือน</th>
                <th>จำนวนเล่ม</th>
                <th>ยอดเงิน</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month}>
                  <td>{monthLabel(m.month, { month: "long", year: "numeric" })}</td>
                  <td>{m.count}</td>
                  <td>{baht(m.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
