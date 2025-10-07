/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

import {
  DPI,
  PRODUCT_W_MM,
  PRODUCT_H_MM,
  DEFAULT_R_MM,
  BLEED_MM,
  CANVAS_W_MM,
  CANVAS_H_MM,
  PAPER_SIZES_MM,
  Paper,
  canvasPixels,
  productRectPx,
  rMmToPx,
  mm2px,
} from "@/lib/units";
import { exportSinglePdf, exportMultiRSheetPdf } from "@/lib/pdf";

type Mode = "cover" | "contain";
type MockColor = "orange" | "silver" | "blue";
type PngBg = "transparent" | "white";
const MOCK_COLOR_META: Record<MockColor, { label: string; swatch: string }> = {
  orange: { label: "橙 Orange", swatch: "#f0922d" },
  silver: { label: "银 Silver", swatch: "#d7dadd" },
  blue: { label: "蓝 Blue", swatch: "#515b90" },
};

// Mock recess calibration params (SVG intrinsic 1200x2400默认值)
type Recess = { x: number; y: number; w: number; h: number; r: number };
const DEFAULT_RECESS: Recess = { x: 220, y: 640, w: 760, h: 1520, r: 120 };
const RECESS_STORAGE_KEY = "mock_recess_params_v1";

const R_MIN = 4;
const R_MAX = 12;
const R_STEP = 0.5;

function useImage(src: string | null) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!src) {
      setImg(null);
      return;
    }
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => setImg(im);
    im.src = src;
  }, [src]);
  return img;
}

export default function DesignTool() {
  // States
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("cover");
  const [paper, setPaper] = useState<Paper>("A4");
  const [rMm, setRMm] = useState<number>(DEFAULT_R_MM);
  const [bleedOn, setBleedOn] = useState<boolean>(true);
  const [mockColor, setMockColor] = useState<MockColor>("orange");
  const [pngBg, setPngBg] = useState<PngBg>("white");
  const [zoom, setZoom] = useState<number>(1); // 1 = fit
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  // Mock recess calibration
  const [recess, setRecess] = useState<Recess>(DEFAULT_RECESS);
  const [calibrate, setCalibrate] = useState<boolean>(false);

  const img = useImage(fileUrl);

  // Canvas refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mockCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Pixel geometry
  const geom = useMemo(() => {
    const px = canvasPixels(DPI);
    const rect = productRectPx(DPI);
    const rpx = rMmToPx(rMm);
    return { px, rect, rpx };
  }, [rMm]);

  // Helpers: draw rounded rect path
  const pathRoundedRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  };

  // Compute draw transform for uploaded image inside product rect
  const computePlacement = (imgEl: HTMLImageElement, rect: { w: number; h: number }, mode: Mode, zoom: number) => {
    const iw = imgEl.naturalWidth;
    const ih = imgEl.naturalHeight;
    const rw = rect.w;
    const rh = rect.h;
    const scaleCover = Math.max(rw / iw, rh / ih);
    const scaleContain = Math.min(rw / iw, rh / ih);
    const scale = (mode === "cover" ? scaleCover : scaleContain) * zoom;
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (rw - dw) / 2;
    const dy = (rh - dh) / 2;
    return { dx, dy, dw, dh };
  };

  // Drag to pan inside product rect
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let dragging = false;
    let last: { x: number; y: number } | null = null;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      last = { x: e.clientX, y: e.clientY };
      (e.target as Element).setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging || !last) return;
      const dx = e.clientX - last.x;
      const dy = e.clientY - last.y;
      setOffset((o) => ({ x: o.x + dx, y: o.y + dy }));
      last = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      dragging = false;
      last = null;
      (e.target as Element).releasePointerCapture(e.pointerId);
    };

    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  // Draw main canvas (template preview)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { px, rect, rpx } = geom;
    canvas.width = px.w;
    canvas.height = px.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // background (PNG 导出底色可选)
    ctx.clearRect(0, 0, px.w, px.h);
    if (pngBg === "white") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, px.w, px.h);
    }

    // product clipping
    ctx.save();
    pathRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, rpx);
    ctx.clip();

    // draw uploaded image
    if (img) {
      const place = computePlacement(img, rect, mode, zoom);
      ctx.drawImage(img, rect.x + place.dx + offset.x, rect.y + place.dy + offset.y, place.dw, place.dh);
    } else {
      // checkerboard placeholder
      const s = 32;
      for (let y = rect.y; y < rect.y + rect.h; y += s) {
        for (let x = rect.x; x < rect.x + rect.w; x += s) {
          ctx.fillStyle = ((x + y) / s) % 2 === 0 ? "#f0f0f0" : "#e2e2e2";
          ctx.fillRect(x, y, s, s);
        }
      }
    }
    ctx.restore();

    // outline product area
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 2;
    pathRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, rpx);
    ctx.stroke();

    // bleed frame
    if (bleedOn) {
      ctx.strokeStyle = "#ef4444";
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(0.5, 0.5, px.w - 1, px.h - 1);
      ctx.setLineDash([]);
    }



    // captions removed from PNG export
  }, [geom, img, mode, zoom, offset, bleedOn, rMm, pngBg]);

  // Draw mock preview canvas (fit user image only into phone back-plate recess)
  useEffect(() => {
    const canvas = mockCanvasRef.current;
    if (!canvas) return;

    // Mock intrinsic size (our SVGs): 1200 x 2400
    const MOCK_W = 1200;
    const MOCK_H = 2400;

    // Render preview size (smaller for performance)
    const targetW = 500; // px
    const scale = targetW / MOCK_W;
    const targetH = Math.round(MOCK_H * scale);

    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const mockImg = new Image();
    mockImg.onload = () => {
      // 1) Draw phone mock background (scaled to canvas)
      ctx.drawImage(mockImg, 0, 0, targetW, targetH);

      // 2) Compute recess rect on canvas in px (from calibrated params)
      const rx = recess.x * scale;
      const ry = recess.y * scale;
      const rw = recess.w * scale;
      const rh = recess.h * scale;
      const rr = recess.r * scale;

      // 3) Clip to recess rounded rect
      ctx.save();
      pathRoundedRect(ctx as any, rx, ry, rw, rh, rr);
      ctx.clip();

      // 4) Draw uploaded image inside recess using the same mode/zoom,
      //    but with offset scaled to recess vs product rect ratio.
      if (img) {
        // Rect used on left canvas (product area without bleed)
        const leftRect = geom.rect; // px in left canvas
        // Scale offset proportionally to recess size
        const kx = rw / leftRect.w;
        const ky = rh / leftRect.h;

        const place = computePlacement(img, { w: rw, h: rh }, mode, zoom);
        ctx.drawImage(
          img,
          rx + place.dx + offset.x * kx,
          ry + place.dy + offset.y * ky,
          place.dw,
          place.dh
        );
      }
      ctx.restore();

      // 5) Optional subtle outline of recess for clarity
      ctx.strokeStyle = "rgba(0,0,0,0.35)";
      ctx.lineWidth = 1.5;
      pathRoundedRect(ctx as any, rx, ry, rw, rh, rr);
      ctx.stroke();
    };
    mockImg.src = `/mock/mock-${mockColor}.svg`;
  }, [geom, img, mode, zoom, offset, mockColor, recess]);

  // Handlers
  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    setFileUrl(url);
  };

  const exportPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    const ts = new Date().toISOString().replaceAll(":", "-").slice(0, 19);
    a.href = url;
    a.download = `backplate_${PRODUCT_W_MM}x${PRODUCT_H_MM}_R${rMm.toFixed(1)}_${DPI}dpi_${pngBg}_${ts}.png`;
    a.click();
  };

  const exportPdf = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pngUrl = canvas.toDataURL("image/png");
    const resp = await fetch(pngUrl);
    const pngBytes = new Uint8Array(await resp.arrayBuffer());
    await exportSinglePdf({
      paper,
      rMm,
      pngBytes,
      withBleed: bleedOn,
    });
  };

  const exportMultiR = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pngUrl = canvas.toDataURL("image/png");
    const resp = await fetch(pngUrl);
    const pngBytes = new Uint8Array(await resp.arrayBuffer());
    await exportMultiRSheetPdf({
      paper,
      basePng: pngBytes,
      rListMm: [4, 6, 8, 10, 12],
    });
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_1fr_360px]">
      {/* Left: Upload + Controls */}
      <section className="space-y-4">
        <div className="rounded-lg border bg-white p-4 shadow-sm">
          <label className="block text-sm font-medium text-gray-700">
            上传图片 Upload Image
          </label>
          <input
            type="file"
            accept="image/*"
            onChange={onFile}
            className="mt-2 w-full text-sm"
          />
          <p className="mt-2 text-xs text-gray-500">
            建议高分辨率图片。High-resolution image recommended.
          </p>
        </div>

        <div className="rounded-lg border bg-white p-4 shadow-sm space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700">
              圆角 R (mm)
            </label>
            <input
              type="range"
              min={R_MIN}
              max={R_MAX}
              step={R_STEP}
              value={rMm}
              onChange={(e) => setRMm(parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="mt-1 text-xs text-gray-600">
              R = {rMm.toFixed(1)} mm
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700">
                填充模式 Mode
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as Mode)}
                className="mt-1 w-full rounded border px-2 py-1 text-sm"
              >
                <option value="cover">Cover（铺满）</option>
                <option value="contain">Contain（不裁切）</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                纸张 Paper
              </label>
              <select
                value={paper}
                onChange={(e) => setPaper(e.target.value as Paper)}
                className="mt-1 w-full rounded border px-2 py-1 text-sm"
              >
                <option value="A4">A4</option>
                <option value="Letter">Letter</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              缩放 Zoom
            </label>
            <input
              type="range"
              min={0.5}
              max={3}
              step={0.01}
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="mt-1 text-xs text-gray-600">拖动画布可平移 Drag to pan.</div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              PNG 背景 PNG Background
            </label>
            <select
              value={pngBg}
              onChange={(e) => setPngBg(e.target.value as PngBg)}
              className="mt-1 w-full rounded border px-2 py-1 text-sm"
            >
              <option value="white">白底 White</option>
              <option value="transparent">透明 Transparent</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <input
              id="bleed"
              type="checkbox"
              checked={bleedOn}
              onChange={(e) => setBleedOn(e.target.checked)}
            />
            <label htmlFor="bleed" className="text-sm text-gray-700">
              出血 2 mm（推荐）Bleed 2 mm (recommended)
            </label>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              手机外观颜色 Phone Mock Color
            </label>
            <div className="mt-2 flex gap-2">
              {(Object.keys(MOCK_COLOR_META) as MockColor[]).map((c) => (
                <button
                  key={c}
                  onClick={() => setMockColor(c)}
                  title={MOCK_COLOR_META[c].label}
                  className={`flex items-center gap-2 rounded border px-2 py-1 text-sm transition-colors ${
                    mockColor === c ? "border-black bg-gray-100" : "border-gray-300 bg-white hover:bg-gray-50"
                  }`}
                >
                  <span
                    className="inline-block h-4 w-4 rounded-full"
                    style={{ backgroundColor: MOCK_COLOR_META[c].swatch }}
                  />
                  <span className="text-xs">{MOCK_COLOR_META[c].label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-2">
            <button
              onClick={exportPng}
              className="rounded bg-black px-3 py-2 text-sm font-medium text-white hover:bg-gray-800"
            >
              导出 PNG（300 DPI，含出血）Export PNG
            </button>
            {/* PDF export temporarily disabled */}
            <p className="text-xs text-gray-500">
              PDF 导出暂不可用 · PDF export temporarily unavailable.
            </p>
            {/* Multi-R sheet export temporarily disabled */}
            <p className="text-xs text-gray-500">
              多 R 试片页暂不可用 · Multi-R test sheet temporarily unavailable.
            </p>
          </div>
        </div>
      </section>

      {/* Middle: Template Preview */}
      <section className="rounded-lg border bg-white p-4 shadow-sm">
        <h3 className="mb-2 text-sm font-medium text-gray-700">
          模板预览 Template Preview（实际导出像素：{canvasPixels().w} × {canvasPixels().h} px）
        </h3>
        <div className="overflow-auto rounded border bg-gray-100 p-2">
          <canvas ref={canvasRef} className="block max-w-full" />
        </div>
        <p className="mt-2 text-xs text-gray-600">
          打印请使用“实际大小/100%/不缩放”，并用 50.00 mm 方块校准。Print at actual size 100% and verify with the 50.00 mm square.
        </p>
      </section>

      {/* Right: Mock Preview */}
      <section className="rounded-lg border bg-white p-4 shadow-sm">
        <h3 className="mb-2 text-sm font-medium text-gray-700">
          Mock 预览 Phone Mock Preview
        </h3>
        <div className="overflow-hidden rounded border bg-gray-100 p-2">
          <canvas ref={mockCanvasRef} className="block w-full" />
        </div>

        {/* Calibration panel */}
        <div className="mt-3 rounded border bg-gray-50 p-3">
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={calibrate}
              onChange={(e) => setCalibrate(e.target.checked)}
            />
            启用凹槽校准模式 · Enable recess calibration
          </label>
          {calibrate && (
            <div className="mt-2 grid grid-cols-5 gap-2 text-xs">
              {(["x","y","w","h","r"] as (keyof Recess)[]).map((k) => (
                <div key={k}>
                  <label className="block text-gray-600">{k.toUpperCase()}</label>
                  <input
                    type="number"
                    className="w-full rounded border px-2 py-1"
                    value={recess[k]}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setRecess((prev) => ({ ...prev, [k]: v }));
                    }}
                  />
                </div>
              ))}
              <div className="col-span-5 flex gap-2">
                <button
                  className="rounded border px-2 py-1"
                  onClick={() => {
                    setRecess(DEFAULT_RECESS);
                    try { localStorage.removeItem(RECESS_STORAGE_KEY); } catch {}
                  }}
                >
                  恢复默认 Reset
                </button>
                <button
                  className="rounded border px-2 py-1"
                  onClick={() => {
                    try { localStorage.setItem(RECESS_STORAGE_KEY, JSON.stringify(recess)); } catch {}
                  }}
                >
                  保存到本地 Save
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-3 text-xs text-gray-600">
          说明：此为视觉预览，实际导出以左侧模板为准。This is a visual preview; exports use the left template.
        </div>
        <div className="mt-4 rounded bg-amber-50 p-3 text-xs text-amber-800">
          若手机壳内边缘有倒角/内缩，实测 R 可能略小；以贴合无翘边为准。If the inner edge has chamfer/undercut, the effective R may be smaller; prioritize flush fit without edge lift.
        </div>
      </section>
    </div>
  );
}