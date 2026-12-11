export const FRAME_PRESETS = ["#2f7d4f", "#b98a2f", "#2f7d93", "#7a4fb0", "#8a4f3f"];
export const normalizeColor = (color: string) => /^#[0-9a-f]{6}$/i.test(color.trim()) ? color.trim().toLowerCase() : null;
export type RGB = { r: number; g: number; b: number };
export type HSV = { h: number; s: number; v: number };

export function hexToRgb(hex: string): RGB {
  const value = Number.parseInt(hex.slice(1), 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}
export function rgbToHex({ r, g, b }: RGB): string {
  return "#" + [r, g, b].map((value) => Math.round(value).toString(16).padStart(2, "0")).join("");
}
export function rgbToHsv({ r, g, b }: RGB): HSV {
  const values = [r, g, b].map((value) => value / 255);
  const [red, green, blue] = values;
  const max = Math.max(...values), min = Math.min(...values), delta = max - min;
  const sector = delta === 0 ? 0 : max === red ? (green - blue) / delta : max === green ? (blue - red) / delta + 2 : (red - green) / delta + 4;
  return { h: (sector * 60 + 360) % 360, s: max === 0 ? 0 : delta / max, v: max };
}
export function hsvToRgb({ h, s, v }: HSV): RGB {
  const channel = (offset: number) => {
    const k = (offset + h / 60) % 6;
    return Math.round(255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return { r: channel(5), g: channel(3), b: channel(1) };
}
export function recentColorsAfterUse(colors: string[], color: string): string[] {
  const hex = normalizeColor(color);
  const clean = [...new Set(colors.map(normalizeColor).filter((value): value is string => value !== null && !FRAME_PRESETS.includes(value)))];
  if (!hex || FRAME_PRESETS.includes(hex)) return clean.slice(0, 6);
  return [hex, ...clean.filter((value) => value !== hex)].slice(0, 6);
}
