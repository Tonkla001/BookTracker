import { ImageResponse } from "next/og";
import { getCurrentUser } from "@/lib/auth";
import { getShelfEditions, todayInBangkok } from "@/lib/data";
import { getLibrary } from "@/lib/library";
import { loadThaiFont } from "@/lib/og-font";
import { collectionSummary } from "@/lib/shelf";

// การ์ดสรุปชั้นหนังสือของผู้ใช้ที่ล็อกอินอยู่ ขนาด 4:5 เหมาะกับโพสต์ลงโซเชียล
const W = 1080;
const H = 1350;

/** ดึงรูปปกมาเป็น data URL เอง ถ้ารูปไหนโหลดไม่ได้ก็ข้ามไป ไม่ให้ทั้งการ์ดพัง */
async function inlineImage(url: string | null): Promise<string | null> {
  if (!url || !/^https:\/\//.test(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "image/jpeg";
    if (!type.startsWith("image/")) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("ต้องเข้าสู่ระบบก่อน", { status: 401 });

  const today = todayInBangkok();
  const library = await getLibrary(user);
  const editions = await getShelfEditions(library.followed, library.owned);
  const s = collectionSummary(editions, library.owned, today);
  const covers = await Promise.all(s.top.map((t) => inlineImage(t.cover)));

  const host = new URL(request.url).host;
  const stats = [
    { label: "ติดตาม", value: `${library.followed.size} เรื่อง` },
    { label: "เก็บครบ", value: `${s.complete} เรื่อง` },
    { label: "มูลค่าที่สะสม", value: `${s.value.toLocaleString("th-TH")} บาท` },
  ];
  const texts = [
    "ชั้นหนังสือของฉัน",
    "เล่มในชั้น",
    "จาก",
    "เรื่อง",
    "เรื่องที่สะสมมากที่สุด",
    "เล่ม",
    ...stats.flatMap((x) => [x.label, x.value]),
    ...s.top.map((t) => t.title),
  ].join("");
  const font = await loadThaiFont(`NextVol${texts}0123456789,.${host}`);
  if (!font) return new Response("โหลดฟอนต์ไม่สำเร็จ ลองใหม่อีกครั้ง", { status: 503 });

  const image = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: 80,
          color: "white",
          fontFamily: "Noto Sans Thai",
          background: "linear-gradient(160deg, #0b1530 0%, #000000 45%, #111827 100%)",
        }}
      >
        <div style={{ display: "flex", fontSize: 56, fontWeight: 700, letterSpacing: -2 }}>
          Next<span style={{ color: "#3b82f6" }}>Vol</span>
        </div>
        <div style={{ display: "flex", fontSize: 44, color: "#94a3b8", marginTop: 40 }}>ชั้นหนังสือของฉัน</div>
        <div style={{ display: "flex", alignItems: "baseline", marginTop: 8 }}>
          <span style={{ fontSize: 220, fontWeight: 700, lineHeight: 1, letterSpacing: -8 }}>{s.ownedVolumes}</span>
          <span style={{ fontSize: 56, marginLeft: 24, color: "#cbd5e1" }}>เล่มในชั้น</span>
        </div>
        <div style={{ display: "flex", fontSize: 36, color: "#94a3b8", marginTop: 8 }}>
          จาก {s.series} เรื่อง
        </div>

        <div style={{ display: "flex", gap: 20, marginTop: 56 }}>
          {stats.map((x) => (
            <div
              key={x.label}
              style={{
                display: "flex",
                flexDirection: "column",
                flex: 1,
                padding: "24px 28px",
                borderRadius: 24,
                background: "rgba(30, 41, 59, 0.6)",
                border: "2px solid #1e293b",
              }}
            >
              <span style={{ fontSize: 28, color: "#94a3b8" }}>{x.label}</span>
              <span style={{ fontSize: 40, fontWeight: 700, marginTop: 4 }}>{x.value}</span>
            </div>
          ))}
        </div>

        {s.top.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", marginTop: 56 }}>
            <span style={{ fontSize: 30, color: "#94a3b8" }}>เรื่องที่สะสมมากที่สุด</span>
            <div style={{ display: "flex", gap: 24, marginTop: 20 }}>
              {s.top.map((t, i) => (
                <div key={i} style={{ display: "flex", flexDirection: "column", width: 210 }}>
                  {covers[i] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={covers[i]!} width={210} height={290} style={{ borderRadius: 16, objectFit: "cover" }} alt="" />
                  ) : (
                    <div style={{ display: "flex", width: 210, height: 290, borderRadius: 16, backgroundImage: `linear-gradient(160deg, ${t.from}, ${t.to})` }} />
                  )}
                  <span style={{ fontSize: 24, marginTop: 12, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
                    {t.title}
                  </span>
                  <span style={{ fontSize: 22, color: "#34d399" }}>{t.owned} เล่ม</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: "flex", marginTop: "auto", fontSize: 26, color: "#64748b" }}>{host}</div>
      </div>
    ),
    { width: W, height: H, fonts: [{ name: "Noto Sans Thai", data: font, weight: 700, style: "normal" }] },
  );
  // ข้อมูลส่วนตัวของแต่ละคน ห้ามแคชร่วมกัน
  image.headers.set("Cache-Control", "private, no-store");
  return image;
}
