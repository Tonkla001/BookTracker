import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "เกี่ยวกับ NextVol และการติดต่อ",
  description: "NextVol คือใคร ข้อมูลวันวางขายมาจากไหน และสำนักพิมพ์ติดต่อขอแก้ไขหรือเอาข้อมูลออกได้อย่างไร",
};

const REPO = "https://github.com/Tonkla001/BookTracker";
const ISSUES = `${REPO}/issues`;

export default function AboutPage() {
  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-8 leading-relaxed text-slate-300">
      <header>
        <h1 className="text-3xl font-bold text-slate-100">เกี่ยวกับ NextVol</h1>
        <p className="mt-4">
          NextVol เป็นเว็บรวมประกาศมังงะและไลท์โนเวลฉบับแปลไทย ไว้ดูว่าแต่ละสำนักพิมพ์ประกาศลิขสิทธิ์เรื่องใหม่อะไรบ้าง แล้วตามไปที่ประกาศทางการ นอกจากนี้ยังดูวันวางขายและจดว่ามีเล่มไหนแล้วได้
          ทำเป็นโปรเจกต์ส่วนตัว ไม่มีโฆษณา ไม่เก็บเงิน และไม่ได้เป็นเว็บไซต์ทางการของสำนักพิมพ์ใด
        </p>
      </header>

      <Section title="ข้อมูลมาจากไหน">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <b className="text-slate-100">ข้อมูลฉบับไทย</b> (วันประกาศลิขสิทธิ์ เลขเล่ม วันวางขาย ราคา) มาจากประกาศทางการของสำนักพิมพ์ ทุกรายการในหน้าลิขสิทธิ์ใหม่และทุกเล่มในหน้าเรื่องมีลิงก์
            ไปยังประกาศต้นทาง ตรวจย้อนกลับได้เสมอ
          </li>
          <li>
            ผู้ใช้ช่วยแจ้งข้อมูลเล่มใหม่ได้ แต่ทุกรายการต้องแนบลิงก์ประกาศ และขึ้นเว็บหลังผู้ดูแลเปิดเทียบกับประกาศแล้วเท่านั้น
          </li>
          <li>เก็บเฉพาะข้อเท็จจริง ไม่คัดลอกข้อความหรือรูปภาพจากประกาศของสำนักพิมพ์ และไม่ใช้โปรแกรมดึงข้อมูลจากเว็บไซต์ของสำนักพิมพ์อัตโนมัติ</li>
          <li>
            <b className="text-slate-100">ชื่อญี่ปุ่น ผู้แต่ง และจำนวนเล่มต้นฉบับ</b> มาจาก AniList (ฐานข้อมูลสาธารณะของต้นฉบับญี่ปุ่น)
          </li>
          <li>
            <b className="text-slate-100">ปกที่เห็นเป็นปกที่เว็บวาดขึ้นเองจากชื่อเรื่อง</b> ไม่ใช่ภาพปกจริง เพราะภาพปกเป็นลิขสิทธิ์ของสำนักพิมพ์และนักวาด
            จะใช้ปกฉบับไทยเฉพาะเรื่องที่สำนักพิมพ์อนุญาตแล้วเท่านั้น
          </li>
          <li>วันวางขายและราคาอาจเปลี่ยนแปลงได้ ควรตรวจสอบกับประกาศของสำนักพิมพ์ก่อนสั่งซื้อทุกครั้ง</li>
        </ul>
      </Section>

      <Section title="สำหรับสำนักพิมพ์">
        <p>ถ้าข้อมูลเรื่องของท่านไม่ถูกต้อง ไม่ครบ หรือไม่ต้องการให้แสดงบนเว็บนี้ แจ้งได้ตลอด ผู้ดูแลจะแก้ไขหรือนำออกให้</p>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>
            แก้วันวางขายหรือราคา หรือเพิ่มเล่มใหม่: ใช้หน้า{" "}
            <Link href="/submit" className="text-blue-400 underline underline-offset-2 hover:text-blue-300">
              แจ้งข้อมูลเล่ม
            </Link>{" "}
            พร้อมลิงก์ประกาศ (ต้องเข้าสู่ระบบ)
          </li>
          <li>ขอนำข้อมูลออก อนุญาตให้ใช้ปกฉบับไทย หรือให้ลิงก์ไปยังร้านค้าทางการของสำนักพิมพ์: ติดต่อผู้ดูแลตามช่องทางด้านล่าง</li>
        </ul>
      </Section>

      <Section title="ติดต่อ">
        <p>
          ติดต่อผู้ดูแลได้ที่{" "}
          <a href={ISSUES} target="_blank" rel="noopener noreferrer" className="text-blue-400 underline underline-offset-2 hover:text-blue-300">
            GitHub ของโปรเจกต์
          </a>{" "}
          (เปิด Issue ใหม่) ซึ่งเป็นหน้าสาธารณะ กรุณาอย่าใส่ข้อมูลส่วนตัว
        </p>
        <p className="mt-2 text-sm text-slate-400">
          ซอร์สโค้ดของเว็บเปิดให้ดูได้ที่{" "}
          <a href={REPO} target="_blank" rel="noopener noreferrer" className="text-blue-400 underline underline-offset-2 hover:text-blue-300">
            github.com/Tonkla001/BookTracker
          </a>{" "}
          · อ่าน
          <Link href="/privacy" className="text-blue-400 underline underline-offset-2 hover:text-blue-300">
            นโยบายความเป็นส่วนตัว
          </Link>
        </p>
      </Section>
    </article>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-xl font-semibold text-slate-100">{title}</h2>
      {children}
    </section>
  );
}
