import { feedEditionIds } from "@/lib/account";
import { getEditionsByIds, todayInBangkok } from "@/lib/data";
import { buildIcs, releaseEvents } from "@/lib/ics";

// ลิงก์ปฏิทินส่วนตัวสำหรับสมัครรับ (Google Calendar / Apple Calendar ดึงซ้ำเองเป็นระยะ)
// แอปปฏิทินไม่ส่ง cookie มา จึงยืนยันตัวด้วย token ลับในลิงก์แทน (ลงท้าย .ics ให้แอปบางตัวรู้จักชนิดไฟล์)
export async function GET(request: Request, ctx: RouteContext<"/calendar/feed/[token]">) {
  const { token } = await ctx.params;
  const ids = await feedEditionIds(token.replace(/\.ics$/, ""));
  if (!ids) return new Response("ไม่พบปฏิทินนี้", { status: 404 });

  const editions = ids.length ? await getEditionsByIds(ids) : [];
  const events = releaseEvents(editions, { today: todayInBangkok(), origin: new URL(request.url).origin });

  return new Response(buildIcs(events, { name: "NextVol วันวางขาย" }), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Cache-Control": "private, max-age=900",
      // ลิงก์มี token ลับ ไม่ให้เครื่องมือค้นหาเก็บ
      "X-Robots-Tag": "noindex",
    },
  });
}
