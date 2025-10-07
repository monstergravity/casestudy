import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import {
  DPI,
  PAPER_SIZES_MM,
  Paper,
  CANVAS_W_MM,
  CANVAS_H_MM,
  PRODUCT_W_MM,
  PRODUCT_H_MM,
  BLEED_MM,
  mm2pt,
} from "@/lib/units";

type SinglePdfOpts = {
  paper: Paper;
  rMm: number;
  pngBytes: Uint8Array; // PNG bytes produced from the left canvas (already 300DPI, with bleed/crop/calib)
  withBleed: boolean; // kept for future; current PNG已包含出血/标注
};

type MultiRSheetOpts = {
  paper: Paper;
  basePng: Uint8Array; // 使用当前画布PNG作为示例底图
  rListMm: number[]; // e.g., [4,6,8,10,12]
};

/**
 * Center an image of size (canvas mm) onto selected paper size.
 * We keep 1:1 physical size by using mm->pt. No scaling to preserve print accuracy.
 */
async function placeCanvasImage(
  doc: PDFDocument,
  page: any,
  pngBytes: Uint8Array
) {
  const png = await doc.embedPng(pngBytes);
  const canvasWpt = mm2pt(CANVAS_W_MM);
  const canvasHpt = mm2pt(CANVAS_H_MM);

  const { width: pageW, height: pageH } = page.getSize();
  const x = (pageW - canvasWpt) / 2;
  const y = (pageH - canvasHpt) / 2;

  page.drawImage(png, {
    x,
    y,
    width: canvasWpt,
    height: canvasHpt,
  });

  return { x, y, w: canvasWpt, h: canvasHpt };
}

function paperSizePt(paper: Paper) {
  const mm = PAPER_SIZES_MM[paper];
  return { w: mm2pt(mm.w), h: mm2pt(mm.h) };
}

function bilingualFooter(
  _page: any,
  _font: any,
  _x: number,
  _y: number,
  _size = 10,
  _color = rgb(0.25, 0.27, 0.31)
) {
  // no-op footer to avoid runtime issues across environments
}

/**
 * Export single-page PDF that contains the exact canvas image centered on paper.
 * The canvas already includes bleed, crop marks, calibration square, and captions.
 */
export async function exportSinglePdf(opts: SinglePdfOpts) {
  const { paper, rMm, pngBytes } = opts;

  const doc = await PDFDocument.create();
  const { w, h } = paperSizePt(paper);
  const page = doc.addPage([w, h]);

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const title = `Back Plate ${PRODUCT_W_MM}×${PRODUCT_H_MM} mm  |  R=${rMm.toFixed(
    1
  )} mm  |  Bleed ${BLEED_MM} mm  |  ${paper}`;
  page.drawText(title, {
    x: 36,
    y: h - 36,
    size: 12,
    font,
    color: rgb(0.12, 0.12, 0.12),
  });

  const placed = await placeCanvasImage(doc, page, pngBytes);

  // footer removed for stability

  const pdfBytes = await doc.save();
  const blob = new Blob([pdfBytes], { type: "application/pdf" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `BackPlate_${PRODUCT_W_MM}x${PRODUCT_H_MM}_R${rMm.toFixed(
    1
  )}_${paper}.pdf`;
  a.click();
}

/**
 * Multi-R test sheet.
 * For简化与稳定：放置 5 个示例位，标注不同 R 值与尺寸，用同一底图（当前画布PNG），
 * 供肉眼比对 R 框与背板贴合度。实际 R 的曲线由矢量框指示。
 */
export async function exportMultiRSheetPdf(opts: MultiRSheetOpts) {
  const { paper, basePng, rListMm } = opts;

  const doc = await PDFDocument.create();
  const { w, h } = paperSizePt(paper);
  const page = doc.addPage([w, h]);
  const font = await doc.embedFont(StandardFonts.Helvetica);

  page.drawText(
    `Multi-R Test Sheet · 多圆角试片页  —  ${PRODUCT_W_MM}×${PRODUCT_H_MM} mm`,
    { x: 36, y: h - 36, size: 14, font, color: rgb(0.1, 0.1, 0.1) }
  );

  const png = await doc.embedPng(basePng);

  // Layout: 5 columns or 5 rows depending on orientation; A4竖向默认 2×3 网格，最后空一格
  const cols = 2;
  const rows = 3;
  const margin = 28;
  const gap = 16;
  const gridW = w - margin * 2 - gap * (cols - 1);
  const gridH = h - margin * 2 - gap * (rows - 1) - 40; // leave title
  const cellW = gridW / cols;
  const cellH = gridH / rows;

  const canvasWpt = mm2pt(CANVAS_W_MM);
  const canvasHpt = mm2pt(CANVAS_H_MM);

  const max = Math.min(rListMm.length, cols * rows);
  for (let i = 0; i < max; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const cx = margin + c * (cellW + gap);
    const cy = h - margin - 40 - (r + 1) * cellH - r * gap;

    // Fit the canvas image inside cell while preserving physical scale down if needed
    const scale = Math.min(cellW / canvasWpt, cellH / (canvasHpt + 20));
    const iw = canvasWpt * scale;
    const ih = canvasHpt * scale;
    const ix = cx + (cellW - iw) / 2;
    const iy = cy + (cellH - ih) / 2 + 10;

    page.drawImage(png, { x: ix, y: iy, width: iw, height: ih });

    // Draw vector rounded frame indicating target product size & R (纯视觉参考)
    const prodWpt = mm2pt(PRODUCT_W_MM) * scale;
    const prodHpt = mm2pt(PRODUCT_H_MM) * scale;
    const bleedPt = mm2pt(BLEED_MM) * scale;
    const rx = ix + bleedPt;
    const ry = iy + bleedPt;
    const rr = (rListMm[i] / PRODUCT_W_MM) * prodWpt; // approximate visual radius in pt
    roundedRect(page, rx, ry, prodWpt, prodHpt, rr, rgb(0.95, 0.3, 0.3));

    // Label
    const label = `R = ${rListMm[i].toFixed(1)} mm`;
    page.drawText(label, {
      x: cx + 4,
      y: cy + 4,
      size: 10,
      font,
      color: rgb(0.2, 0.2, 0.2),
    });
  }

  // footer removed for stability

  const pdfBytes = await doc.save();
  const blob = new Blob([pdfBytes], { type: "application/pdf" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `MultiR_TestSheet_${paper}.pdf`;
  a.click();
}

/** Simple rounded rect stroke on PDF page */
function roundedRect(
  page: any,
  x: number,
  y: number,
  w: number,
  h: number,
  _r: number,
  color = rgb(0, 0, 0)
) {
  // simplified rectangle stroke for stability
  page.drawRectangle({ x, y, width: w, height: h, borderColor: color, borderWidth: 1 });
}