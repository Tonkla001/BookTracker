import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "นโยบายความเป็นส่วนตัว – NextVol",
  description: "NextVol เก็บข้อมูลอะไรบ้าง ใช้ทำอะไร เก็บนานแค่ไหน และขอดาวน์โหลดหรือลบข้อมูลได้อย่างไร",
};

const REPO_ISSUES = "https://github.com/Tonkla001/BookTracker/issues";

export default function PrivacyPage() {
  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-8 leading-relaxed text-slate-300">
      <header>
        <h1 className="text-3xl font-bold text-slate-100">นโยบายความเป็นส่วนตัว</h1>
        <p className="mt-2 text-sm text-slate-400">ปรับปรุงล่าสุด 5 ธันวาคม 2569</p>
        <p className="mt-4">
          NextVol เป็นเว็บติดตามวันวางขายมังงะและไลท์โนเวลฉบับแปลไทย ทำเป็นโปรเจกต์ส่วนตัว ไม่มีโฆษณา ไม่ขายข้อมูล
          และเก็บข้อมูลส่วนบุคคลเท่าที่จำเป็นให้เว็บทำงานได้เท่านั้น ตามหลักของพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA)
        </p>
      </header>

      <Section title="ข้อมูลที่เก็บ">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <b className="text-slate-100">อีเมล</b> เมื่อเข้าสู่ระบบด้วยอีเมล ใช้ส่งลิงก์เข้าสู่ระบบและระบุว่าเป็นบัญชีของคุณ เราไม่ส่งอีเมลอื่นนอกจากลิงก์เข้าสู่ระบบ
            (บัญชีทดลองจากปุ่ม &quot;ลองใช้เลย&quot; ไม่มีอีเมล)
          </li>
          <li>
            <b className="text-slate-100">ข้อมูลการใช้งานที่คุณบันทึกเอง</b> เรื่องที่ติดตาม และเล่มที่มีแล้ว
          </li>
          <li>
            <b className="text-slate-100">ข้อมูลเล่มที่คุณแจ้ง</b> เช่น วันวางขาย ราคา และลิงก์ประกาศ เพื่อให้แอดมินตรวจก่อนขึ้นเว็บ
            (เมื่ออนุมัติแล้ว วันที่และราคาจะเป็นข้อมูลสาธารณะของเล่มนั้น โดยไม่แสดงว่าใครเป็นคนแจ้ง)
          </li>
          <li>
            <b className="text-slate-100">ลิงก์ปฏิทินส่วนตัว</b> ถ้าคุณสร้างไว้ เป็นรหัสสุ่มที่ใช้ดึงวันวางขายของเรื่องที่ติดตามไปแสดงในแอปปฏิทิน
          </li>
        </ul>
      </Section>

      <Section title="Cookie และข้อมูลในเบราว์เซอร์">
        <ul className="list-disc space-y-2 pl-5">
          <li>Cookie สำหรับจำว่าคุณเข้าสู่ระบบอยู่ (จำเป็นต่อการใช้งาน ไม่ได้ใช้ติดตามข้ามเว็บ)</li>
          <li>ค่าที่เลือกในหน้าเว็บ เช่น สีไม้และลายไม้ของชั้นหนังสือ เก็บไว้ในเบราว์เซอร์ของคุณเท่านั้น ไม่ได้ส่งมาที่เซิร์ฟเวอร์</li>
          <li>ไม่มีระบบวิเคราะห์ผู้เข้าชม ไม่มีโฆษณา และไม่มี cookie ของบุคคลที่สาม</li>
        </ul>
      </Section>

      <Section title="ผู้ให้บริการที่เกี่ยวข้อง">
        <p>เว็บใช้บริการภายนอกต่อไปนี้ ซึ่งอาจเก็บข้อมูลบนเซิร์ฟเวอร์นอกประเทศไทย</p>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>
            <b className="text-slate-100">Supabase</b> ฐานข้อมูลและระบบเข้าสู่ระบบ เก็บอีเมลและข้อมูลที่บันทึกไว้
          </li>
          <li>
            <b className="text-slate-100">Vercel</b> โฮสต์เว็บ อาจบันทึกข้อมูลการเข้าถึงทางเทคนิค เช่น IP address ชั่วคราวเพื่อความปลอดภัยของระบบ
          </li>
          <li>
            <b className="text-slate-100">AniList</b> แหล่งข้อมูลต้นฉบับของเรื่อง เซิร์ฟเวอร์ของเราเป็นคนดึงข้อมูลเอง ไม่ได้ส่งข้อมูลของคุณไปที่ AniList
          </li>
        </ul>
      </Section>

      <Section title="เก็บนานแค่ไหน">
        <ul className="list-disc space-y-2 pl-5">
          <li>บัญชีที่เข้าสู่ระบบด้วยอีเมล เก็บไว้จนกว่าคุณจะลบบัญชี</li>
          <li>บัญชีทดลอง ลบอัตโนมัติเมื่อครบ 7 วัน</li>
        </ul>
      </Section>

      <Section title="สิทธิ์ของคุณ">
        <p>คุณมีสิทธิ์ขอดู ขอสำเนา แก้ไข และลบข้อมูลส่วนบุคคลของคุณ ซึ่งทำเองได้ทันทีในหน้า</p>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>
            <Link href="/account" className="text-blue-400 underline underline-offset-2 hover:text-blue-300">
              บัญชีของฉัน
            </Link>{" "}
            ดาวน์โหลดข้อมูลทั้งหมดเป็นไฟล์ JSON หรือลบบัญชีพร้อมข้อมูลทั้งหมด
          </li>
          <li>หน้าเรื่องและชั้นหนังสือ แก้ไขเรื่องที่ติดตามและเล่มที่มีได้ตลอด</li>
          <li>หน้าปฏิทิน ยกเลิกลิงก์ปฏิทินส่วนตัวได้ทุกเมื่อ</li>
        </ul>
      </Section>

      <Section title="ติดต่อ">
        <p>
          มีคำถามหรือต้องการใช้สิทธิ์เรื่องข้อมูลส่วนบุคคล ติดต่อผู้ดูแลได้ที่{" "}
          <a href={REPO_ISSUES} target="_blank" rel="noopener noreferrer" className="text-blue-400 underline underline-offset-2 hover:text-blue-300">
            GitHub ของโปรเจกต์
          </a>{" "}
          (กรุณาอย่าโพสต์อีเมลหรือข้อมูลส่วนตัวในหน้าสาธารณะ)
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
