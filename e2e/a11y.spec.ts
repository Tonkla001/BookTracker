import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// ตรวจการเข้าถึง (accessibility) ด้วย axe-core ตามเกณฑ์ WCAG 2.1 ระดับ A และ AA
// ถ้าหน้าไหนมีปัญหา เทสต์จะพิมพ์รายการปัญหาพร้อม selector ของจุดที่ผิดออกมา

// แถวที่ค่อย ๆ ปรากฏตอนเลื่อน (.reveal) จะจางอยู่ถ้ายังไม่เลื่อนถึง axe จะนับเป็นสีจาง
// จึงตรวจแบบลดการเคลื่อนไหว (เว็บปิดแอนิเมชันให้) เพื่อวัดสีจริงของเนื้อหา
test.use({ reducedMotion: "reduce" });

async function expectNoViolations(page: Page) {
  // รอให้ส่วนที่โหลดตามมา (Suspense) แสดงครบก่อนตรวจ
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".skeleton:not(.absolute)")).toHaveCount(0);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = violations.map(
    (v) => `${v.id} (${v.impact}): ${v.help}\n${v.nodes.map((n) => `   - ${n.target.join(" ")}`).join("\n")}`,
  );
  expect(summary, summary.join("\n")).toEqual([]);
}

const publicPages = ["/", "/announcements", "/search", "/calendar", "/series/apothecary-diaries", "/login", "/about", "/privacy"];

for (const path of publicPages) {
  test(`a11y: ${path}`, async ({ page }) => {
    await page.goto(path);
    await expectNoViolations(page);
  });
}

test("a11y: หน้าของบัญชีทดลอง (ชั้นหนังสือ ต้องซื้อ บัญชี แจ้งข้อมูล)", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "ลองใช้เลย ไม่ต้องสมัคร" }).click();
  await expect(page).toHaveURL(/\/shelf/);
  for (const path of ["/shelf", "/shelf?view=shelf", "/buylist", "/account", "/submit"]) {
    await test.step(path, async () => {
      await page.goto(path);
      await expectNoViolations(page);
    });
  }
});
