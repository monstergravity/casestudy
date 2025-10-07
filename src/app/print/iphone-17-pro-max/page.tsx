import DesignTool from '@/components/DesignTool';

export const metadata = {
  title: 'Back Plate Print Tool | iPhone 17 Pro Max',
  description:
    'Upload an image, preview on phone mock, and export print-ready PNG/PDF with bleed, crop marks, and calibration square. 背板模板打印工具。',
};

export default function Page() {
  return (
    <main className="min-h-screen bg-neutral-50">
      <div className="mx-auto max-w-7xl px-4 py-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          iPhone 17 Pro Max 背板打印工具 · Back Plate Print Tool
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          模板 72 × 108 mm，默认圆角 R=8 mm，可调。Export A4/Letter, 300 DPI, with 2 mm bleed, crop marks, 50 mm calibration square.
        </p>
        <div className="mt-6">
          <DesignTool />
        </div>
      </div>
    </main>
  );
}