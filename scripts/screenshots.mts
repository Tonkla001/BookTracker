// ถ่ายภาพหน้าจอสำหรับ README (docs/screenshots/*.png) จากเว็บในโหมดทดลอง ให้ภาพตรงกับ UI ล่าสุดเสมอ
// วิธีใช้ (ต้องไม่มี .env.local เพื่อให้เป็นโหมดทดลอง ไม่แตะฐานข้อมูลจริง):
//   npm run build && npx next start -p 3200
//   npm run screenshots              (อีกหน้าต่างหนึ่ง)
// ภาพ shelf.gif ยังทำด้วยมือ สคริปต์นี้ไม่ได้สร้าง
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, devices, type Page } from "@playwright/test";

if (existsSync(".env.local")) {
  throw new Error("ต้องถ่ายในโหมดทดลอง: ย้าย .env.local ออกชั่วคราว แล้ว build ใหม่");
}

const BASE = process.env.BASE_URL ?? "http://localhost:3200";
const OUT = new URL("../docs/screenshots/", import.meta.url);
// reducedMotion: ปิดแอนิเมชัน (ตัวเลขนับขึ้น แท่งกราฟค่อย ๆ โต) ไม่งั้นภาพจะถ่ายติดตอนแอนิเมชันยังไม่จบ
const context = { locale: "th-TH", timezoneId: "Asia/Bangkok", colorScheme: "dark" as const, reducedMotion: "reduce" as const };

/** รอให้ฟอนต์และปก (รูปจาก AniList) ที่อยู่ในจอโหลดเสร็จก่อนถ่าย รอไม่เกิน 10 วินาที */
async function settle(page: Page) {
  await page.waitForLoadState("load");
  await page.evaluate(async () => {
    await document.fonts.ready;
    // รูปแบบ lazy ที่อยู่นอกจอจะไม่โหลดเลย ถ้ารอทุกรูปจะค้างตลอดไป จึงรอเฉพาะรูปในจอ
    const onScreen = [...document.images].filter((i) => !i.complete && i.getBoundingClientRect().top < innerHeight);
    const loaded = Promise.all(onScreen.map((i) => new Promise((r) => (i.addEventListener("load", r), i.addEventListener("error", r)))));
    await Promise.race([loaded, new Promise((r) => setTimeout(r, 10_000))]);
  });
  await page.waitForTimeout(500); // ให้แอนิเมชันตอนเข้าหน้าเล่นจบ
}

async function shot(page: Page, path: string, name: string, fullPage = false) {
  await page.goto(BASE + path);
  await settle(page);
  // scale "css": ภาพมือถือไม่ต้องละเอียดเท่าจอจริง (2.6 เท่า) ไฟล์เล็กลงมาก
  await page.screenshot({ path: fileURLToPath(new URL(name, OUT)), fullPage, scale: "css" });
  console.log("✓", name);
}

const browser = await chromium.launch();

// จอคอม (ไม่ล็อกอิน)
const desktop = await browser.newPage({ ...context, viewport: { width: 1280, height: 900 } });
await shot(desktop, "/", "home.png");
await shot(desktop, "/calendar", "calendar.png");
await shot(desktop, "/series/frieren", "series.png");

// ล็อกอินด้วยบัญชีทดลอง แล้วถ่ายหน้าที่ต้องล็อกอิน
await desktop.goto(BASE + "/login");
await desktop.getByRole("button", { name: "ลองใช้เลย ไม่ต้องสมัคร" }).click();
await desktop.waitForURL(/\/shelf/);
await shot(desktop, "/shelf", "shelf.png");
await shot(desktop, "/buylist", "buylist.png");

// มือถือ
const mobile = await browser.newPage({ ...context, ...devices["Pixel 7"] });
await shot(mobile, "/series/frieren", "mobile.png");

await browser.close();
