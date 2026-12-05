import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// เทสต์ end-to-end เปิดเว็บจริงในเบราว์เซอร์ แล้วกดใช้งานแบบผู้ใช้ (ในโหมดทดลอง ไม่แตะ Supabase)
// วิธีรัน: npm run build แล้ว npm run test:e2e (ครั้งแรกต้อง npx playwright install chromium)

// ถ้ามี .env.local เว็บจะต่อ Supabase จริง เทสต์จะไปสร้างบัญชีทดลองในฐานข้อมูลจริง จึงไม่ให้รัน
// (บน GitHub Actions ไม่มีไฟล์นี้ จึงเป็นโหมดทดลองเสมอ)
if (existsSync(".env.local") && !process.env.CI) {
  throw new Error("เทสต์ e2e ต้องรันในโหมดทดลอง: ย้าย .env.local ออกชั่วคราว (แล้ว build ใหม่) หรือปล่อยให้รันบน GitHub Actions");
}

const PORT = 3200;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  // หน้าชั้นไม้ 3 มิติโหลดหนัก ตอนรันหลายเทสต์พร้อมกันบนเครื่องช้า บางครั้งเกิน 5 วินาทีที่เป็นค่าเริ่มต้น
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "th-TH",
    timezoneId: "Asia/Bangkok",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, grepInvert: /@mobile/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
