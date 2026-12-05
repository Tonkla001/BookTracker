// ข้อมูลสมมติ (ไว้โชว์การทำงานของเว็บ) ใช้ชื่อสำนักพิมพ์ที่ลงท้ายด้วย "(ตัวอย่าง)" เสมอ
// เว็บใช้ชื่อนี้แยกข้อมูลสมมติออกจากข้อมูลจริง เพื่อติดป้ายและซ่อนได้

export const SAMPLE_MARK = "(ตัวอย่าง)";

export function isSamplePublisher(publisher: { name: string }): boolean {
  return publisher.name.includes(SAMPLE_MARK);
}

/** ชื่อสำนักพิมพ์ที่ตัดคำว่า "(ตัวอย่าง)" ออก ใช้คู่กับป้ายข้อมูลตัวอย่าง จะได้ไม่ซ้ำกัน */
export function publisherLabel(publisher: { name: string }): string {
  return publisher.name.replace(SAMPLE_MARK, "").trim();
}

/** ข้อมูลจริงขึ้นก่อน ข้อมูลตัวอย่างไปไว้ท้าย (เรียงแบบคงลำดับเดิมภายในกลุ่ม) */
export function realFirst<T extends { publisher: { name: string } }>(items: T[]): T[] {
  return [...items.filter((x) => !isSamplePublisher(x.publisher)), ...items.filter((x) => isSamplePublisher(x.publisher))];
}
