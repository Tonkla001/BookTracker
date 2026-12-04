// ฟอนต์ตั้งต้นของ next/og ไม่มีตัวอักษรไทย จึงโหลด Noto Sans Thai เฉพาะตัวอักษรที่ใช้จาก Google Fonts
// ถ้าโหลดไม่ได้ (เช่นไม่มีเน็ตตอน build) จะคืน null ให้ผู้เรียกตัดสินใจเองว่าจะแสดงอะไรแทน
export async function loadThaiFont(text: string, weight = 700): Promise<ArrayBuffer | null> {
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@${weight}&text=${encodeURIComponent(text)}`)
    ).text();
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    const res = await fetch(url);
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}
