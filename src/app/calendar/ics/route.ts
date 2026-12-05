import { getCurrentUser } from "@/lib/auth";
import { getEditionsByIds, todayInBangkok } from "@/lib/data";
import { buildIcs, releaseEvents } from "@/lib/ics";
import { getLibrary } from "@/lib/library";

// ดาวน์โหลดไฟล์ .ics ของเรื่องที่ติดตาม ไปนำเข้าแอปปฏิทินครั้งเดียว (ใช้ cookie ของคนที่ล็อกอินอยู่)
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("ต้องเข้าสู่ระบบก่อน", { status: 401 });

  const library = await getLibrary(user);
  const editions = await getEditionsByIds([...library.followed]);
  const events = releaseEvents(editions, { today: todayInBangkok(), origin: new URL(request.url).origin });

  return new Response(buildIcs(events, { name: "NextVol วันวางขาย" }), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="nextvol.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
