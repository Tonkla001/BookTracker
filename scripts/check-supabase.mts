// ตรวจว่าเชื่อม Supabase ถูกต้องหรือยัง
// รัน: npm run check:supabase
import { createClient } from "@supabase/supabase-js";
import { createLocalDb, diffFingerprints, fingerprint, migrationFor, type FingerprintRow } from "./local-db.mts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
let failed = false;

function report(ok: boolean, label: string, hint = "") {
  console.log(`${ok ? "✅" : "❌"} ${label}${!ok && hint ? `\n   → ${hint}` : ""}`);
  if (!ok) failed = true;
}

if (!url || !key || url.includes("xxxx")) {
  report(false, "พบค่าใน .env.local", "คัดลอก .env.local.example เป็น .env.local แล้วใส่ URL และ key ให้ครบ");
  process.exit(1);
}
report(true, "พบค่าใน .env.local");
if (key.startsWith("sb_secret_") || key.includes("service_role")) {
  report(false, "ใช้ key ที่เปิดเผยได้", "นี่คือ secret key ห้ามใช้ในเว็บ ให้ใช้ anon หรือ publishable key แทน");
  process.exit(1);
}

const supabase = createClient(url, key);

function hintFor(message: string): string {
  if (/does not exist|schema cache/i.test(message)) return "ยังไม่มีตาราง: รัน supabase/setup.sql ใน SQL Editor";
  if (/permission denied/i.test(message)) return "ไม่มีสิทธิ์อ่านตาราง: รัน supabase/setup.sql ใหม่ (มีคำสั่ง grant อยู่ท้ายไฟล์)";
  if (/invalid api key|jwt/i.test(message)) return "key ไม่ถูกต้อง: คัดลอก anon หรือ publishable key ใหม่อีกครั้ง";
  if (/fetch failed|ENOTFOUND/i.test(message)) return "ติดต่อ URL ไม่ได้: ตรวจ NEXT_PUBLIC_SUPABASE_URL";
  return message;
}

const series = await supabase.from("series").select("id", { count: "exact", head: true });
report(!series.error, `อ่านตาราง series ได้${series.error ? "" : ` (${series.count} เรื่อง)`}`, hintFor(series.error?.message ?? ""));

if (!series.error) {
  const vols = await supabase.from("volumes").select("id", { count: "exact", head: true });
  report(!vols.error && (vols.count ?? 0) > 0, `มีข้อมูลเล่ม (${vols.count ?? 0} เล่ม)`, "ตารางว่าง: รัน supabase/setup.sql");

  const joined = await supabase.from("thai_editions").select("id, series(title_th), publisher:publishers(name)").limit(1);
  report(!joined.error, "ดึงข้อมูลข้ามตารางได้", hintFor(joined.error?.message ?? ""));

  // คนที่ไม่ได้ล็อกอินต้องเขียนข้อมูลผู้ใช้ไม่ได้ ถ้าเขียนได้แปลว่า RLS ไม่ทำงาน
  const write = await supabase.from("follows").insert({ user_id: "00000000-0000-0000-0000-000000000000", edition_id: 1 });
  report(!!write.error, "คนที่ไม่ได้ล็อกอินเขียนข้อมูลผู้ใช้ไม่ได้ (RLS ทำงาน)", "อันตราย: เปิด Row Level Security ให้ตาราง follows");

  // ---- ระบบแจ้งข้อมูล + แอดมิน (supabase/migrations/0002_admin.sql) ----
  const source = await supabase.from("volumes").select("source_url").limit(1);
  report(!source.error, "มีคอลัมน์ลิงก์ที่มาของเล่ม (source_url)", "ยังไม่ได้รัน supabase/migrations/0002_admin.sql ใน SQL Editor");

  const subs = await supabase.from("submissions").select("id").limit(1);
  report(!!subs.error || (subs.data?.length ?? 0) === 0, "คนที่ไม่ได้ล็อกอินอ่านข้อมูลที่ผู้ใช้ส่งไม่ได้", "อันตราย: ตรวจ RLS ของตาราง submissions");

  const submit = await supabase.from("submissions").insert({
    edition_id: 1,
    volume_number: 1,
    source_url: "https://example.com",
  });
  report(!!submit.error, "คนที่ไม่ได้ล็อกอินส่งข้อมูลไม่ได้", "อันตราย: ตรวจ RLS ของตาราง submissions");

  const catalog = await supabase.from("publishers").insert({ name: "ทดสอบสิทธิ์" });
  report(!!catalog.error, "คนที่ไม่ได้ล็อกอินเพิ่มสำนักพิมพ์ไม่ได้", "อันตราย: ตรวจ policy admin write ของ publishers");

  const approve = await supabase.rpc("approve_submission", { submission_id: 1 });
  report(!!approve.error, "คนที่ไม่ได้ล็อกอินกดอนุมัติไม่ได้", "อันตราย: ตรวจสิทธิ์ execute ของ approve_submission");

  // ---- โครงสร้างฐานข้อมูลจริงตรงกับ supabase/migrations ไหม ----
  // สร้างฐานข้อมูลจำลองจาก migrations ในเครื่อง แล้วเทียบลายนิ้วมือ (ฟังก์ชัน คอลัมน์ policy constraint) กับของจริง
  const live = await supabase.rpc("schema_fingerprint");
  if (live.error) {
    report(false, "ตรวจโครงสร้างฐานข้อมูลได้", "รัน supabase/migrations/0005_schema_fingerprint.sql ใน SQL Editor ก่อน");
  } else {
    const local = await createLocalDb();
    const expected = await fingerprint(local);
    await local.close();
    const diff = diffFingerprints(expected, live.data as FingerprintRow[]);
    // ของที่ขาดหรือต่างจาก repo ทำให้เว็บทำงานผิดได้ ถือว่าไม่ผ่าน
    // ของที่มีเกินมา (เช่นฟังก์ชันที่ Supabase หรือใครสร้างไว้เอง) ไม่ทำให้เว็บพัง แค่เตือนให้ไปดู
    const label = { missing: "ไม่มีในฐานข้อมูลจริง", different: "ไม่ตรงกับ repo" };
    const wrong = diff.filter((d) => d.problem !== "extra");
    const extra = diff.filter((d) => d.problem === "extra");
    const lines = wrong.map((d) => {
      const file = migrationFor(d.item);
      return `${d.item}: ${label[d.problem as keyof typeof label]}${file ? ` (รัน supabase/migrations/${file} ซ้ำ)` : ""}`;
    });
    report(wrong.length === 0, `โครงสร้างฐานข้อมูลตรงกับ supabase/migrations (${expected.length} รายการ)`, lines.join("\n     "));
    if (extra.length > 0) {
      console.log(
        `⚠️  มีในฐานข้อมูลจริงแต่ไม่มีใน migrations (ไม่ได้ทำให้เว็บพัง ลองดูใน SQL Editor ว่ามาจากไหน):\n${extra.map((d) => `   - ${d.item}`).join("\n")}`,
      );
    }
  }
}

console.log(failed ? "\nยังมีจุดที่ต้องแก้" : "\nเชื่อม Supabase เรียบร้อย 🎉 รัน npm run dev ใหม่ได้เลย");
// ตั้ง exitCode แทน process.exit() ให้ Node ปิดการเชื่อมต่อที่ค้างเองก่อนจบ (process.exit ทันทีทำให้ libuv บน Windows error)
process.exitCode = failed ? 1 : 0;
