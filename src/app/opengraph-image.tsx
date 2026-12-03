import { ImageResponse } from "next/og";

// รูปที่ขึ้นเป็นการ์ดพรีวิวเวลาแชร์ลิงก์ใน LINE, Facebook, LinkedIn, Discord
export const alt = "NextVol: ติดตามมังงะและไลท์โนเวลฉบับแปลไทย";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const THAI_LINE = "เล่มต่อไปออกเมื่อไร? ติดตามมังงะและไลท์โนเวลฉบับแปลไทย";
const EN_LINE = "Release calendar · Bookshelf · Stalled alerts";

// ฟอนต์ตั้งต้นของ next/og ไม่มีตัวอักษรไทย จึงโหลด Noto Sans Thai เฉพาะตัวอักษรที่ใช้จาก Google Fonts
// ถ้าโหลดไม่ได้ (เช่นไม่มีเน็ตตอน build) ก็ยังได้รูป แค่ไม่มีบรรทัดภาษาไทย
async function loadThaiFont(text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@700&text=${encodeURIComponent(text)}`)
    ).text();
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    const res = await fetch(url);
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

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
