import { expect, test } from "@playwright/test";

// session หมดอายุระหว่างใช้งาน แล้วกดไปหน้าที่ต้องล็อกอิน:
// แถบด้านบน (อยู่ใน layout ซึ่งไม่ render ใหม่ตอนเปลี่ยนหน้าในเว็บ) ต้องไม่ค้างว่ายังล็อกอินอยู่
// และหน้าเข้าสู่ระบบต้องบอกเหตุผล พร้อมจำหน้าที่จะกลับไป
test("session หมดอายุ แล้วกดแจ้งข้อมูลเล่ม: แถบด้านบนอัปเดต และบอกให้เข้าสู่ระบบใหม่", async ({ page, context }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "ลองใช้เลย ไม่ต้องสมัคร" }).click();
  await expect(page).toHaveURL(/\/shelf/);

  await page.goto("/series/apothecary-diaries");
  await expect(page.getByRole("link", { name: "ออกจากระบบ" }).or(page.getByRole("button", { name: "ออกจากระบบ" }))).toBeVisible();

  // จำลอง session หมดอายุ: cookie หายไปโดยที่หน้าเว็บยังเปิดค้างอยู่
  await context.clearCookies();
  await page.getByRole("link", { name: /แจ้งข้อมูล/ }).first().click();

  await expect(page).toHaveURL(/\/login\?next=%2Fsubmit/);
  await expect(page.getByText("หน้านี้ต้องเข้าสู่ระบบก่อน")).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "เข้าสู่ระบบ" })).toBeVisible();
  await expect(page.getByRole("button", { name: "ออกจากระบบ" })).toHaveCount(0);
});
