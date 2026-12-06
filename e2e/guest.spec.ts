import { expect, test, type Page } from "@playwright/test";

// ทุกเทสต์ในไฟล์นี้เริ่มจากกด "ลองใช้เลย" (บัญชีทดลองพร้อมเรื่องตัวอย่าง 3 เรื่อง)
async function startGuest(page: Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: "ลองใช้เลย ไม่ต้องสมัคร" }).click();
  await expect(page).toHaveURL(/\/shelf/);
  await expect(page.getByRole("heading", { name: "ชั้นหนังสือของฉัน" })).toBeVisible();
}

test("บัญชีทดลองเห็นชั้นหนังสือพร้อมเรื่องตัวอย่าง และสลับเป็นมุมมองชั้นไม้ได้", async ({ page }) => {
  await startGuest(page);
  await expect(page.getByText("3 เรื่อง").first()).toBeVisible();

  await page.getByRole("link", { name: "ชั้นวาง" }).click();
  await expect(page).toHaveURL(/view=shelf/);
  const shelf = page.getByRole("list", { name: "ชั้นหนังสือ" });
  await expect(shelf).toBeVisible();

  // เลือกสีไม้แล้วเว็บจำไว้หลังรีโหลด
  await page.getByRole("radio", { name: "เชอร์รี่" }).click();
  await page.reload();
  await expect(page.getByRole("radio", { name: "เชอร์รี่" })).toHaveAttribute("aria-checked", "true");
});

test("ติดตามและเลิกติดตามจากหน้าเรื่อง", async ({ page }) => {
  await startGuest(page);
  await page.goto("/series/apothecary-diaries");
  const section = page.locator("section").filter({ has: page.getByRole("heading", { level: 2 }) }).first();

  await section.getByRole("button", { name: "+ ติดตาม" }).click();
  await expect(page.getByText("ติดตามแล้ว ดูได้ที่หน้าชั้นหนังสือ")).toBeVisible();
  await expect(section.getByRole("button", { name: "✓ กำลังติดตาม" })).toBeVisible();

  await section.getByRole("button", { name: "✓ กำลังติดตาม" }).click();
  await expect(section.getByRole("button", { name: "+ ติดตาม" })).toBeVisible();
});

test("ดาวน์โหลดไฟล์ปฏิทิน .ics ของเรื่องที่ติดตาม", async ({ page }) => {
  await startGuest(page);
  await page.goto("/calendar#sync");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "ดาวน์โหลด nextvol.ics" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("nextvol.ics");

  const res = await page.request.get("/calendar/ics");
  expect(res.headers()["content-type"]).toContain("text/calendar");
  const body = await res.text();
  expect(body).toContain("BEGIN:VCALENDAR");
  expect(body).toContain("BEGIN:VEVENT");
});

test("ดาวน์โหลดข้อมูลของฉัน และลบบัญชี", async ({ page }) => {
  await startGuest(page);
  await page.goto("/account");

  const res = await page.request.get("/account/export");
  const data = await res.json();
  expect(data.following).toHaveLength(3);

  const button = page.getByRole("button", { name: "ลบบัญชีและข้อมูลทั้งหมด" });
  await expect(button).toBeDisabled();
  await page.getByLabel(/พิมพ์/).fill("ลบบัญชี");
  await expect(button).toBeEnabled();
  await button.click();

  await expect(page).toHaveURL(/\/account\/deleted/);
  await page.goto("/shelf");
  await expect(page).toHaveURL(/\/login/);
});

test("ติดตามจากปุ่มบุ๊กมาร์กบนการ์ดหน้าแรก แล้วเรื่องขึ้นในชั้นหนังสือ", async ({ page }) => {
  await startGuest(page);
  await page.goto("/");
  // ฉบับไลท์โนเวลออกมาไม่กี่เล่ม จึงไม่อยู่ใน 3 เรื่องที่บัญชีทดลองติดตามให้ตั้งแต่แรก (เลือกเรื่องที่ออกเยอะที่สุด)
  const bookmark = page.getByRole("button", { name: /^ติดตาม .*หมอยาตำรับโคมแดง \(ไลท์โนเวล\)$/ });
  await expect(bookmark).toHaveAttribute("aria-pressed", "false");

  await bookmark.click();
  await expect(bookmark).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/ติดตาม .*หมอยาตำรับโคมแดง \(ไลท์โนเวล\) แล้ว ดูได้ที่หน้าชั้นหนังสือ/)).toBeVisible();

  // บันทึกจริง ไม่ใช่แค่เปลี่ยนบนหน้าจอ: รีโหลดแล้วยังติดตามอยู่ และขึ้นในชั้นหนังสือ
  await page.reload();
  await expect(bookmark).toHaveAttribute("aria-pressed", "true");
  await page.goto("/shelf");
  await expect(page.getByText("4 เรื่อง").first()).toBeVisible();
  await expect(page.getByText(/หมอยาตำรับโคมแดง/).first()).toBeVisible();

  // กดซ้ำจากหน้าค้นหาเพื่อเลิกติดตาม
  await page.goto("/search?q=หมอยา");
  await bookmark.click();
  await expect(bookmark).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText(/เลิกติดตาม .*หมอยาตำรับโคมแดง \(ไลท์โนเวล\) แล้ว/)).toBeVisible();
});
