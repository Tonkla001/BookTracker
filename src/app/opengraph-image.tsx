import { ImageResponse } from "next/og";
import { loadThaiFont } from "@/lib/og-font";

// รูปที่ขึ้นเป็นการ์ดพรีวิวเวลาแชร์ลิงก์ใน LINE, Facebook, LinkedIn, Discord
export const alt = "NextVol: รวมประกาศมังงะและไลท์โนเวลฉบับแปลไทย";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const THAI_LINE = "สนพ. ไหนประกาศลิขสิทธิ์เรื่องใหม่อะไรบ้าง? รวมประกาศมังงะและไลท์โนเวลฉบับแปลไทย";
const EN_LINE = "Release calendar · Bookshelf · Buylist";

const SPINES = [
  { color: "#1e3a8a", height: 300 },
  { color: "#1d4ed8", height: 340 },
  { color: "#2563eb", height: 320 },
  { color: "#3b82f6", height: 360 },
  { color: "#60a5fa", height: 330 },
];

export default async function Image() {
  const thaiFont = await loadThaiFont(`NextVol${THAI_LINE}${EN_LINE}`);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 90px",
          background: "linear-gradient(135deg, #000000 0%, #0b1530 55%, #1e3a8a 100%)",
          color: "white",
          fontFamily: thaiFont ? "Noto Sans Thai" : undefined,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 680 }}>
          <div style={{ display: "flex", fontSize: 120, fontWeight: 700, letterSpacing: -4 }}>
            Next<span style={{ color: "#3b82f6" }}>Vol</span>
          </div>
          {thaiFont && (
            <div style={{ fontSize: 40, lineHeight: 1.5, marginTop: 16, color: "#cbd5e1" }}>
              {THAI_LINE}
            </div>
          )}
          <div style={{ fontSize: 27, marginTop: 28, color: "#64748b" }}>
            {EN_LINE}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 14 }}>
          {SPINES.map((s, i) => (
            <div key={i} style={{ width: 54, height: s.height, background: s.color, borderRadius: 8 }} />
          ))}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: thaiFont ? [{ name: "Noto Sans Thai", data: thaiFont, weight: 700, style: "normal" }] : undefined,
    },
  );
}
