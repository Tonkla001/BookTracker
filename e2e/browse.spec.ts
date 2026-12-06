import { expect, test } from "@playwright/test";

test("หน้าแรกเปิดได้ และค้นหาแล้วเข้าหน้าเรื่องได้", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/NextVol/);

  await page.goto("/search?q=frieren");
  await page.getByRole("link", { name: /Frieren/ }).first().click();
  await expect(page).toHaveURL(/\/series\/frieren/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Frieren");
  await expect(page.getByRole("columnheader", { name: "วันวางขาย" }).first()).toBeVisible();
});

test("ยังไม่ล็อกอิน กดติดตามแล้วพาไปหน้าเข้าสู่ระบบ", async ({ page }) => {
  await page.goto("/series/frieren");
  await page.getByRole("link", { name: "+ ติดตาม" }).first().click();
  await expect(page).toHaveURL(/\/login/);
});

test("ยังไม่ล็อกอิน กดบุ๊กมาร์กบนการ์ดหน้าแรกแล้วพาไปหน้าเข้าสู่ระบบ", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /^ติดตาม .*Frieren \(มังงะ\)$/ }).click();
  await expect(page).toHaveURL(/\/login/);
});

test("หน้าชั้นหนังสือต้องล็อกอินก่อน", async ({ page }) => {
  await page.goto("/shelf");
  await expect(page).toHaveURL(/\/login/);
});

test("ลิงก์นโยบายความเป็นส่วนตัวที่ท้ายเว็บ", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "นโยบายความเป็นส่วนตัว" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "นโยบายความเป็นส่วนตัว" })).toBeVisible();
});

test("ลิงก์เกี่ยวกับและติดต่อที่ท้ายเว็บ บอกช่องทางสำหรับสำนักพิมพ์", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "เกี่ยวกับและติดต่อ" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "เกี่ยวกับ NextVol" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "สำหรับสำนักพิมพ์" })).toBeVisible();
});

test("หน้าประกาศลิขสิทธิ์ใหม่: เรียงจากประกาศล่าสุด กรองตามสำนักพิมพ์ และมีลิงก์ประกาศทางการ", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "ดูประกาศทั้งหมด →" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "ประกาศลิขสิทธิ์ใหม่" })).toBeVisible();
  const items = page.getByRole("main").getByRole("listitem");
  await expect(items).toHaveCount(3);
  // ล่าสุดก่อน: รีเซทชีวิตฯ ฉบับมังงะ (ประกาศ 28 พ.ย. 2569)
  await expect(items.first()).toContainText("รีเซทชีวิต");
  await expect(items.first().getByRole("link", { name: /ประกาศของ รีเซทชีวิต/ })).toHaveAttribute("href", /^https:\/\//);

  await page.getByRole("navigation", { name: "กรองตามสำนักพิมพ์" }).getByRole("link", { name: /ฟ้าใส/ }).click();
  await expect(page).toHaveURL(/publisher=3/);
  await expect(items).toHaveCount(1);
  await expect(items.first()).toContainText("หมอยาตำรับโคมแดง");
});

test("ปฏิทินเปลี่ยนเดือนได้", async ({ page }) => {
  await page.goto("/calendar?m=2026-12");
  await expect(page.getByRole("heading", { name: /ธันวาคม 2569/ })).toBeVisible();
  await page.getByRole("link", { name: "เดือนถัดไป →" }).click();
  await expect(page.getByRole("heading", { name: /มกราคม 2570/ })).toBeVisible();
});

test("มือถือ: ปุ่มในหน้าเรื่องไม่ตัดบรรทัด @mobile", async ({ page }) => {
  await page.goto("/series/frieren");
  const follow = page.getByRole("link", { name: "+ ติดตาม" }).first();
  await expect(follow).toBeVisible();
  const box = await follow.boundingBox();
  // ปุ่มบรรทัดเดียวสูงราว 32px ถ้าตัดเป็นสองบรรทัดจะสูงเกิน 44px
  expect(box!.height).toBeLessThan(44);
});
