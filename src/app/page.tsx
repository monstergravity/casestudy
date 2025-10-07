import Link from "next/link";

export const metadata = {
  title: "Back Plate Print – Home",
  description:
    "Upload an image, preview on phone mock, and export print-ready files for the back-plate template. 支持 PNG/PDF 导出与多R试片页。",
};

export default function HomePage() {
  return (
    <main className="min-h-screen bg-neutral-50">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <h1 className="text-3xl font-semibold tracking-tight">
          背板打印工具 · Back Plate Print Tool
        </h1>
        <p className="mt-3 text-neutral-700">
          这是一个用于手机背板贴纸/喷绘的在线工具：上传图片，预览在手机 Mock 图上，并一键导出可打印的 PNG/PDF。
          This tool helps you create print-ready artwork for phone back plates with live mock previews.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            { src: "/mock/mock-orange.svg", label: "Orange" },
            { src: "/mock/mock-silver.svg", label: "Silver" },
            { src: "/mock/mock-blue.svg", label: "Blue" },
          ].map((m) => (
            <div key={m.label} className="rounded-lg border bg-white p-3 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={m.src}
                alt={m.label}
                className="mx-auto block h-auto w-full rounded border object-contain"
              />
              <div className="mt-2 text-center text-sm text-neutral-600">{m.label}</div>
            </div>
          ))}
        </div>

        <div className="mt-8">
          <Link
            href="/print/iphone-17-pro-max"
            className="inline-flex items-center rounded bg-black px-4 py-2 text-white hover:bg-neutral-800"
          >
            前往打印工具 · Open Print Tool
          </Link>
        </div>

        <hr className="my-10" />

        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border bg-white p-4 shadow-sm">
            <h2 className="text-lg font-medium">规格 Specs</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-neutral-700">
              <li>成品尺寸 Product: 72 × 108 mm</li>
              <li>圆角 Radius: 默认 R=8.0 mm（可调 4–12，步进 0.5）</li>
              <li>出血 Bleed: 2 mm each side（导出画布 76 × 112 mm）</li>
              <li>导出 Export: PNG/PDF · A4/Letter · 300 DPI</li>
              <li>多R试片页 Multi-R test sheet: R = 4/6/8/10/12</li>
            </ul>
          </div>
          <div className="rounded-lg border bg-white p-4 shadow-sm">
            <h2 className="text-lg font-medium">使用说明 Instructions</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-neutral-700">
              <li>上传图片 Upload an image, adjust zoom and position.</li>
              <li>预览在手机 Mock 图上 Preview on the phone mock (orange/silver/blue).</li>
              <li>导出 PNG/PDF 时请选择“实际大小/100%打印”。Print at 100% (Actual Size).</li>
              <li>如果壳内边缘有倒角/内缩，实测 R 可能略小；以贴合无翘边为准。</li>
            </ul>
          </div>
        </section>
      </div>
    </main>
  );
}