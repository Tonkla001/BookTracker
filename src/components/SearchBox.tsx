import Form from "next/form";

export function SearchBox({ defaultValue = "" }: { defaultValue?: string }) {
  return (
    <Form action="/search" className="flex w-full max-w-xl gap-2">
      <input
        name="q"
        defaultValue={defaultValue}
        placeholder="ค้นหาชื่อเรื่อง ไทย อังกฤษ หรือญี่ปุ่น"
        className="flex-1 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-zinc-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-200"
      />
      <button type="submit" className="rounded-lg bg-rose-600 px-5 py-2.5 font-medium text-white hover:bg-rose-700">
        ค้นหา
      </button>
    </Form>
  );
}
