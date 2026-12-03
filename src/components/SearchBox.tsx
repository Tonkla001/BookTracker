import Form from "next/form";

export function SearchBox({ defaultValue = "" }: { defaultValue?: string }) {
  return (
    <Form action="/search" className="flex w-full max-w-xl gap-2">
      <input
        name="q"
        defaultValue={defaultValue}
        placeholder="ค้นหาชื่อเรื่อง ไทย อังกฤษ หรือญี่ปุ่น"
        className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-slate-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30"
      />
      <button type="submit" className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-700">
        ค้นหา
      </button>
    </Form>
  );
}
