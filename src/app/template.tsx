/** สร้างใหม่ทุกครั้งที่เปลี่ยนหน้า ทำให้เนื้อหาค่อย ๆ ลอยขึ้นมา */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-fade-up">{children}</div>;
}
