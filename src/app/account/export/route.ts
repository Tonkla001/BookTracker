import { getCurrentUser } from "@/lib/auth";
import { getShelfEditions } from "@/lib/data";
import { getLibrary } from "@/lib/library";
import { getMySubmissions } from "@/lib/submissions";

// ดาวน์โหลดข้อมูลทั้งหมดของผู้ใช้เป็น JSON (สิทธิ์ขอรับข้อมูลส่วนบุคคลตาม PDPA)
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("ต้องเข้าสู่ระบบก่อน", { status: 401 });

  const library = await getLibrary(user);
  const [editions, submissions] = await Promise.all([getShelfEditions(library.followed, library.owned), getMySubmissions(user)]);
  const data = {
    exported_at: new Date().toISOString(),
    account: { email: user.guest || user.demo ? null : user.email, type: user.guest ? "guest" : user.demo ? "demo" : "email" },
    following: editions
      .filter((e) => library.followed.has(e.id))
      .map((e) => ({ title: e.series.title_th, publisher: e.publisher.name, format: e.format })),
    owned_volumes: editions.flatMap((e) =>
      e.volumes
        .filter((v) => library.owned.has(v.id))
        .map((v) => ({ title: e.series.title_th, publisher: e.publisher.name, volume: v.number })),
    ),
    submissions: submissions.map((s) => ({
      title: s.edition.series.title_th,
      publisher: s.edition.publisher.name,
      volume: s.volume_number,
      release_date: s.release_date,
      price: s.price,
      source_url: s.source_url,
      note: s.note,
      status: s.status,
      created_at: s.created_at,
    })),
  };

  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="nextvol-my-data.json"',
      "Cache-Control": "private, no-store",
    },
  });
}
