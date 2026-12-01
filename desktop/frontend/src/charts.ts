import type { Chart } from "./bridge";
export const chartAxes: Record<string, [string, string]> = {
  formats: ["Формат участия", "Участники, чел."],
  cities: ["Город", "Участники, чел."],
  schedule: ["Дата проведения", "Мастер-классы, шт."],
  popular: ["Мастер-класс", "Предпочтения, шт."],
  scores: ["Интервал баллов", "Участники, чел."],
  priorities: ["Приоритет", "Предпочтения, шт."],
};

export const chartLabel = (label: string) =>
  ({ online: "Онлайн", offline: "Очно" })[label] ?? label;

const palette = [
  "#5C5FEF",
  "#11A4A0",
  "#F29A4B",
  "#D96686",
  "#59A5E8",
  "#8C79C7",
  "#93B65D",
];
export function renderChart(canvas: HTMLCanvasElement, chart: Chart) {
  const scale = window.devicePixelRatio || 1;
  const width = Math.max(1, canvas.clientWidth),
    height = 280;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(scale, scale);
  const dark = document.documentElement.dataset.theme === "dark";
  const background = dark ? "#202a43" : "#fff";
  const text = dark ? "#b5c3df" : "#52617c";
  const foreground = dark ? "#edf2ff" : "#202944";
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  const vals = chart.values.map(Number);
  const labs = chart.labels.map(chartLabel);
  if (!vals.length || vals.every((value) => value === 0)) {
    ctx.fillStyle = text;
    ctx.textAlign = "center";
    ctx.font = "14px system-ui";
    ctx.fillText("Нет данных за выбранный период", width / 2, height / 2);
    return;
  }
  const step = Math.max(1, Math.ceil(Math.max(...vals) / 4));
  const ticks = Math.max(1, Math.ceil(Math.max(...vals) / step));
  const max = step * ticks;
  const font = "12px system-ui, -apple-system, sans-serif";
  ctx.font = font;
  ctx.lineWidth = 1;
  if (chart.kind === "doughnut") {
    const total = vals.reduce((a, b) => a + b, 0) || 1;
    const x = width * 0.35,
      y = height * 0.5,
      r = Math.min(height * 0.36, width * 0.24);
    let start = -Math.PI / 2;
    vals.forEach((v, i) => {
      const a = (v / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x, y, r, start, start + a);
      ctx.arc(x, y, r * 0.57, start + a, start, true);
      ctx.closePath();
      ctx.fillStyle = palette[i % palette.length];
      ctx.fill();
      start += a;
    });
    ctx.textAlign = "center";
    ctx.fillStyle = foreground;
    ctx.font = "700 21px system-ui";
    ctx.fillText(total.toLocaleString("ru"), x, y + 7);
    ctx.textAlign = "left";
    ctx.font = font;
    labs.forEach((label, i) => {
      const ly = 43 + i * 30;
      ctx.fillStyle = palette[i % palette.length];
      ctx.fillRect(width * 0.65, ly - 10, 10, 10);
      ctx.fillStyle = text;
      const title = label.length > 17 ? label.slice(0, 16) + "…" : label;
      ctx.fillText(`${title} (${vals[i]})`, width * 0.65 + 17, ly);
    });
    return;
  }
  const left = 61,
    right = 18,
    top = 22,
    bottom = 68;
  const w = width - left - right,
    h = height - top - bottom;
  ctx.strokeStyle = dark ? "#404e6b" : "#e7eaf1";
  ctx.lineWidth = 1;
  ctx.textAlign = "right";
  ctx.fillStyle = text;
  ctx.font = font;
  for (let k = 0; k <= ticks; k++) {
    const t = k / ticks,
      y = top + h * (1 - t);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(left + w, y);
    ctx.stroke();
    ctx.fillText(String(k * step), left - 9, y + 4);
  }
  const [category, measure] = chartAxes[chart.key];
  ctx.save();
  ctx.translate(15, top + h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.fillText(measure, 0, 0);
  ctx.restore();
  if (chart.kind === "line") {
    ctx.beginPath();
    ctx.strokeStyle = palette[0];
    ctx.lineWidth = 3;
    vals.forEach((v, i) => {
      const x = left + w * (i / Math.max(vals.length - 1, 1)),
        y = top + h * (1 - v / max);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();
    vals.forEach((v, i) => {
      const x = left + (w * i) / Math.max(vals.length - 1, 1),
        y = top + h * (1 - v / max);
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = background;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = palette[0];
      ctx.stroke();
    });
  } else {
    const stride = w / Math.max(vals.length, 1),
      bw = Math.min(52, stride * 0.62);
    vals.forEach((v, i) => {
      ctx.fillStyle = palette[i % palette.length];
      const bh = (h * v) / max;
      ctx.beginPath();
      ctx.roundRect(
        left + i * stride + (stride - bw) / 2,
        top + h - bh,
        bw,
        bh,
        5,
      );
      ctx.fill();
    });
  }
  ctx.font = "11px system-ui";
  ctx.fillStyle = text;
  ctx.textAlign = "center";
  const labelStep = Math.max(1, Math.ceil(labs.length * 36 / w));
  const labelWidth = Math.min((w * labelStep / Math.max(labs.length, 1)) * 0.9, 140);
  labs.forEach((s, i) => {
    if (i % labelStep !== 0) return;
    const x =
      chart.kind === "line"
        ? left + (w * i) / Math.max(labs.length - 1, 1)
        : left + (w * (i + 0.5)) / Math.max(labs.length, 1);
    const short = s.length > 15 ? s.slice(0, 13) + "…" : s;
    const [first, ...rest] = short.split(" ");
    const second = rest.join(" ").slice(0, 15);
    const halfWidth =
      Math.min(labelWidth, Math.max(ctx.measureText(first).width, ctx.measureText(second).width)) / 2;
    const paddedX = Math.max(halfWidth + 4, Math.min(x, width - halfWidth - 4));
    ctx.fillText(first, paddedX, top + h + 21, labelWidth);
    if (second) ctx.fillText(second, paddedX, top + h + 35, labelWidth);
  });
  ctx.font = font;
  ctx.fillText(category, left + w / 2, height - 12);
}
