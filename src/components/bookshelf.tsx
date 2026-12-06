import Link from "next/link";
import { accentColor } from "@/components/ui";
import type { EditionDetail } from "@/lib/types";
import { WoodCabinet } from "@/components/wood-cabinet";

/** สีพื้นของเล่ม (ใช้ตอนรูปปกยังโหลดไม่เสร็จ และเป็นสีปกหลัง): สีหลักของปกผสมโทนเข้มให้เข้ากับตู้ */
function bookTones(accent: string) {
  return {
    base: `color-mix(in oklab, ${accent} 42%, #0b1220)`,
    dark: `color-mix(in oklab, ${accent} 22%, #05080f)`,
  };
}

const ROW = 230; // ความสูงแต่ละชั้น (px) รวมแผ่นชั้น
const BOARD = 18; // ความหนาขอบหน้าแผ่นชั้นไม้
const SPINE = 28; // ความหนาสันหนังสือ
// สีไม้ ผนัง แผ่นชั้น และไฟ อยู่ใน globals.css (.wood / .cabinet) เลือกสีได้จากปุ่มใน WoodCabinet

/**
 * ชั้นหนังสือ 3 มิติ: เล่มที่มีเป็นกล่องมีสัน ปกหน้า ปกหลัง และขอบกระดาษ ชี้แล้วดึงออกมาหมุนโชว์ปก
 * เล่มที่ขาดเป็นโฮโลแกรมโปร่ง แต่ละเล่มเป็น flex item ของตัวเอง เรื่องยาว ๆ จึงต่อขึ้นชั้นถัดไปได้
 */
export function Bookshelf({ editions, owned, today }: { editions: EditionDetail[]; owned: Set<number>; today: string }) {
  const groups = editions
    .map((e) => ({ edition: e, volumes: e.volumes.filter((v) => v.release_date !== null && v.release_date <= today) }))
    .filter((g) => g.volumes.length > 0);

  if (groups.length === 0) {
    return <p className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">ยังไม่มีเล่มที่วางขายแล้วในชั้นหนังสือ</p>;
  }

  const total = groups.reduce((n, g) => n + g.volumes.length, 0);
  const mine = groups.reduce((n, g) => n + g.volumes.filter((v) => owned.has(v.id)).length, 0);

  return (
    <WoodCabinet
      row={ROW}
      board={BOARD}
      info={
        <span className="text-xs text-slate-400">
          มี {mine}/{total} เล่ม · {groups.length} เรื่อง
          <span className="hidden sm:inline"> · ชี้ที่หนังสือเพื่อดึงออกมาดูปก</span>
        </span>
      }
    >
      <ul className="cabinet flex flex-wrap items-end px-6" aria-label="ชั้นหนังสือ">
        {groups.flatMap(({ edition, volumes }, gi) => {
          const accent = accentColor(edition.series, edition.format);
          const tone = bookTones(accent);
          const cover = edition.series.cover_url;
          const items = volumes.map((v, i) => {
            const have = owned.has(v.id);
            const h = 136 + ((v.number * 37) % 5) * 8;
            const d = Math.round(h * 0.68);
            // ขึ้นต้นด้วยข้อความเดียวกับที่เห็นบนสัน (ชื่อเรื่อง + เลขเล่ม) คนที่สั่งด้วยเสียงจะพูดตามที่เห็นได้ (WCAG 2.5.3)
            const label = `${edition.series.title_th} ${v.number} · ${have ? "มีแล้ว" : "ยังขาด"}`;
            return (
              <li
                key={v.id}
                className="book-slot relative flex animate-rise items-end"
                style={{ height: ROW, paddingBottom: BOARD, animationDelay: `${Math.min(gi * 4 + i, 80) * 12}ms` }}
              >
                <span
                  className="hud pointer-events-none absolute left-1/2 whitespace-nowrap rounded-md border border-amber-200/30 bg-stone-950/85 px-2 py-1 text-[11px] text-amber-50 shadow-[0_6px_20px_rgb(0_0_0/0.6)] backdrop-blur"
                  style={{ bottom: BOARD + h + 10 }}
                >
                  {edition.series.title_th} #{v.number}
                  <span className={have ? "text-emerald-300" : "text-amber-300"}>{have ? " · มีแล้ว" : " · ยังขาด"}</span>
                </span>
                {have ? (
                  <Link
                    href={`/series/${edition.series.slug}`}
                    aria-label={label}
                    className="book3d"
                    style={{ "--w": `${SPINE}px`, "--h": `${h}px`, "--d": `${d}px` } as React.CSSProperties}
                  >
                    <span
                      className="spine flex flex-col items-center justify-between overflow-hidden py-2 text-white"
                      style={{ background: `linear-gradient(to bottom, ${tone.base}, ${tone.dark})` }}
                    >
                      {/* สันใช้ภาพจากปกจริงตัดเป็นแถบแคบ ๆ แล้วไล่เงาให้ดูโค้งแบบสันหนังสือ */}
                      {cover && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={cover}
                          alt=""
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-cover"
                          style={{ objectPosition: "35% 30%" }}
                        />
                      )}
                      <span
                        className="absolute inset-0"
                        style={{
                          background:
                            "linear-gradient(90deg, rgb(0 0 0 / 0.55), rgb(0 0 0 / 0.1) 30%, rgb(255 255 255 / 0.14) 50%, rgb(0 0 0 / 0.1) 70%, rgb(0 0 0 / 0.6)), linear-gradient(to bottom, rgb(0 0 0 / 0.55), rgb(0 0 0 / 0.15) 25%, rgb(0 0 0 / 0.15) 70%, rgb(0 0 0 / 0.7))",
                        }}
                      />
                      <span className="relative flex w-full flex-col gap-[3px]">
                        <span className="h-[2px] w-full bg-white/80" />
                        <span className="h-px w-full bg-white/50" />
                      </span>
                      <span className="relative flex max-h-[68%] w-[78%] justify-center rounded-[2px] bg-black/60 py-1.5 backdrop-blur-[1px]">
                        <span className="overflow-hidden text-ellipsis whitespace-nowrap text-[10px] font-semibold leading-none [writing-mode:vertical-rl]">
                          {edition.series.title_th}
                        </span>
                      </span>
                      {/* ช่องว่างนี้ไม่มีผลกับ layout แบบ flex แต่ทำให้ข้อความของลิงก์อ่านเป็น "ชื่อเรื่อง เลขเล่ม" ไม่ติดกัน */}{" "}
                      <span className="relative rounded-sm bg-black/55 px-0.5 text-[11px] font-black leading-tight">{v.number}</span>
                    </span>
                    <span className="front" style={{ background: tone.base }}>
                      {cover && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={cover} alt="" loading="lazy" className="h-full w-full object-cover" />
                      )}
                      <span className="absolute inset-0 bg-gradient-to-r from-black/40 via-transparent to-white/10" />
                      {/* เลขบนหน้าปกวาดด้วย CSS เพื่อไม่ให้เลขเล่มซ้ำสองครั้งในข้อความของลิงก์ */}
                      <span
                        data-n={`#${v.number}`}
                        className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 text-[11px] font-bold text-white after:content-[attr(data-n)]"
                      />
                    </span>
                    <span className="back" style={{ background: tone.dark }} />
                    <span className="pages" />
                  </Link>
                ) : (
                  <Link
                    href={`/series/${edition.series.slug}`}
                    aria-label={label}
                    className="book-ghost flex flex-col items-center justify-end rounded-[2px] pb-2 font-mono text-[10px] font-bold outline-none focus-visible:ring-2 focus-visible:ring-current"
                    style={{ width: SPINE, height: h }}
                  >
                    {v.number}
                  </Link>
                )}
              </li>
            );
          });
          // ที่กั้นหนังสือระหว่างเรื่อง
          return gi < groups.length - 1
            ? [
                ...items,
                <li key={`gap-${edition.id}`} aria-hidden="true" className="flex items-end justify-center px-2" style={{ height: ROW, paddingBottom: BOARD }}>
                  {/* ที่กั้นหนังสือทองเหลือง */}
                  <span className="h-20 w-2 rounded-t-[3px] bg-gradient-to-r from-[#7a5a24] via-[#e6c27a] to-[#8a6528] shadow-[2px_0_6px_rgb(0_0_0/0.6)]" />
                </li>,
              ]
            : items;
        })}
      </ul>
    </WoodCabinet>
  );
}
