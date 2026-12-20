import { CanvasTexture, SRGBColorSpace } from "three";

export type CardTone = "paper" | "ink" | "signal";

export type CardSpec = {
  kicker: string;
  title: string;
  rows?: readonly { key: string; value: string; alarm?: boolean }[];
  stamp?: { text: string; alarm?: boolean };
  index?: string;
  tone?: CardTone;
};

const DISPLAY = '"Mona Sans", sans-serif';
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const palette: Record<
  CardTone,
  { bg: string; fg: string; quiet: string; rule: string }
> = {
  paper: { bg: "#fbfaf7", fg: "#0b0b0b", quiet: "#6b6b6b", rule: "#d9d6cf" },
  ink: { bg: "#151515", fg: "#f4f2ee", quiet: "#9a9893", rule: "#2e2e2e" },
  signal: { bg: "#ff5a1f", fg: "#0b0b0b", quiet: "#4a1a08", rule: "#ff8a5c" },
};
const ALARM = "#e0251b";

/** Draws an editorial card face to a canvas texture (width 1024). */
export function cardTexture(spec: CardSpec, aspect: number) {
  const width = 1024;
  const height = Math.round(width / aspect);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const colors = palette[spec.tone ?? "paper"];
  if (ctx) {
    const pad = 64;
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = colors.quiet;
    ctx.font = `700 26px ${MONO}`;
    ctx.fillText(spec.kicker.toUpperCase(), pad, pad + 20);
    if (spec.index) {
      ctx.textAlign = "right";
      ctx.fillText(spec.index, width - pad, pad + 20);
      ctx.textAlign = "left";
    }
    ctx.fillStyle = colors.rule;
    ctx.fillRect(pad, pad + 46, width - pad * 2, 3);
    ctx.fillStyle = colors.fg;
    ctx.font = `800 76px ${DISPLAY}`;
    ctx.fillText(spec.title, pad - 4, pad + 140);
    (spec.rows ?? []).forEach((row, i) => {
      const y = pad + 236 + i * 70;
      ctx.fillStyle = colors.quiet;
      ctx.font = `600 28px ${MONO}`;
      ctx.fillText(row.key, pad, y);
      ctx.fillStyle = row.alarm ? ALARM : colors.fg;
      ctx.font = `${row.alarm ? 800 : 600} 36px ${MONO}`;
      ctx.fillText(row.value, pad + 230, y);
      if (row.alarm) {
        ctx.fillRect(pad + 230, y + 12, ctx.measureText(row.value).width, 4);
      }
    });
    if (spec.stamp) {
      const color = spec.stamp.alarm ? ALARM : colors.fg;
      ctx.save();
      ctx.font = `900 46px ${DISPLAY}`;
      const text = spec.stamp.text.toUpperCase();
      const w = ctx.measureText(text).width + 56;
      ctx.translate(width - pad - w / 2, height - pad - 40);
      ctx.rotate(-0.06);
      ctx.strokeStyle = color;
      ctx.lineWidth = 6;
      ctx.strokeRect(-w / 2, -40, w, 80);
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.fillText(text, 0, 16);
      ctx.restore();
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Resolves once the display face is ready to draw on canvas. */
export function fontsReady() {
  if (typeof document === "undefined" || !document.fonts)
    return Promise.resolve();
  return Promise.all([
    document.fonts.load(`800 76px ${DISPLAY}`),
    document.fonts.load(`900 46px ${DISPLAY}`),
  ]).then(
    () => undefined,
    () => undefined,
  );
}
