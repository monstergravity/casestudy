/**
 * Units and size helpers for 300 DPI print workflow
 * Dual-language comments kept concise.
 */

export const DPI = 300;

// Base sizes in mm (裁切成品尺寸)
export const PRODUCT_W_MM = 72;
export const PRODUCT_H_MM = 108;
export const DEFAULT_R_MM = 8;

// Bleed in mm (each side)
export const BLEED_MM = 2;

// Canvas with bleed
export const CANVAS_W_MM = PRODUCT_W_MM + 2 * BLEED_MM; // 76
export const CANVAS_H_MM = PRODUCT_H_MM + 2 * BLEED_MM; // 112

// Paper sizes in mm
export type Paper = 'A4' | 'Letter';
export const PAPER_SIZES_MM: Record<Paper, { w: number; h: number }> = {
  A4: { w: 210, h: 297 },
  Letter: { w: 215.9, h: 279.4 },
};

export const mm2px = (mm: number, dpi = DPI) => Math.round((mm / 25.4) * dpi);
export const px2mm = (px: number, dpi = DPI) => (px / dpi) * 25.4;
export const mm2pt = (mm: number) => (mm / 25.4) * 72; // PDF points

export const rMmToPx = (rMm: number) => (rMm / 25.4) * DPI;

/** Canvas target pixels at DPI */
export const canvasPixels = (dpi = DPI) => ({
  w: mm2px(CANVAS_W_MM, dpi),
  h: mm2px(CANVAS_H_MM, dpi),
  productWpx: mm2px(PRODUCT_W_MM, dpi),
  productHpx: mm2px(PRODUCT_H_MM, dpi),
});

/** Placement of product rect inside bleed canvas (px) */
export const productRectPx = (dpi = DPI) => {
  const bw = mm2px(BLEED_MM, dpi);
  const bh = mm2px(BLEED_MM, dpi);
  return {
    x: bw,
    y: bh,
    w: mm2px(PRODUCT_W_MM, dpi),
    h: mm2px(PRODUCT_H_MM, dpi),
  };
};