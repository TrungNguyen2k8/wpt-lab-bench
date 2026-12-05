/**
 * Publication-ready CSV (RFC-4180 + UTF-8 BOM) and high-DPI PNG chart export utilities.
 */

function escapeCsvCell(value: string | number): string {
  const str = typeof value === 'number'
    ? (Number.isFinite(value) ? String(value) : '')
    : String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports tabular experiment data as an RFC-4180 CSV file with UTF-8 BOM
 * so Excel, MATLAB, and Python pandas open units/symbols (µ, η, θ, °, Ω) cleanly.
 */
export function exportToCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const csvContent = '\uFEFF' + lines.join('\r\n') + '\r\n';
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const safeName = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  triggerBlobDownload(blob, safeName);
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function normalizeColor(raw: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.startsWith('rgb(')) {
    const nums = trimmed.match(/\d+/g);
    if (nums && nums.length >= 3) {
      const hex = nums
        .slice(0, 3)
        .map((n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0'))
        .join('');
      return `#${hex}`;
    }
  }
  return trimmed;
}

const LIGHT_TEXT_HEXES = new Set([
  '#94a3b8',
  '#cbd5e1',
  '#e2e8f0',
  '#f8fafc',
  '#f1f5f9',
  '#64748b',
  '#e5e7eb',
  '#d1d5db',
  '#ffffff',
  '#fff',
  'white',
]);

const DARK_GRID_OR_AXIS_HEXES = new Set([
  '#94a3b8',
  '#cbd5e1',
  '#e2e8f0',
  '#f8fafc',
  '#64748b',
  '#475569',
  '#334155',
  '#1e293b',
  '#0f172a',
]);

const WHITE_BG_DATA_STROKE_MAP: Record<string, string> = {
  '#22d3ee': '#0284c7', // bright cyan -> publication sky/blue
  '#38bdf8': '#0369a1',
  '#67e8f9': '#0284c7',
  '#facc15': '#ca8a04', // bright yellow -> deep gold/amber
  '#fde047': '#ca8a04',
  '#fbbf24': '#d97706',
  '#f59e0b': '#d97706',
  '#4ade80': '#15803d', // bright green -> forest green
  '#34d399': '#047857',
  '#f87171': '#dc2626',
  '#ef4444': '#dc2626',
  '#c084fc': '#7e22ce',
  '#a78bfa': '#6d28d9',
};

function remapSvgForWhitePaper(svg: SVGSVGElement): void {
  const textEls = svg.querySelectorAll('text, tspan');
  textEls.forEach((el) => {
    const fill = normalizeColor(el.getAttribute('fill'));
    if (!fill || LIGHT_TEXT_HEXES.has(fill) || DARK_GRID_OR_AXIS_HEXES.has(fill)) {
      el.setAttribute('fill', '#0f172a');
    }
    const style = el.getAttribute('style');
    if (style && /fill\s*:/i.test(style)) {
      el.setAttribute('style', style.replace(/fill\s*:[^;]+;?/gi, 'fill: #0f172a;'));
    }
    if (!el.getAttribute('font-family')) {
      el.setAttribute('font-family', 'Inter, system-ui, -apple-system, sans-serif');
    }
  });

  // Remap Recharts gridlines to subtle publication gray
  const gridLines = svg.querySelectorAll(
    '.recharts-cartesian-grid line, .recharts-cartesian-grid-horizontal line, .recharts-cartesian-grid-vertical line'
  );
  gridLines.forEach((line) => {
    line.setAttribute('stroke', '#cbd5e1');
  });

  // Remap Recharts axis lines and ticks to dark slate
  const axisLines = svg.querySelectorAll(
    '.recharts-cartesian-axis-line, .recharts-cartesian-axis-tick-line'
  );
  axisLines.forEach((line) => {
    line.setAttribute('stroke', '#334155');
  });

  // Remap remaining strokes & fills (bright cyan/yellow data strokes, dark-mode chrome)
  const allShapes = svg.querySelectorAll('path, line, rect, circle, polygon, polyline');
  allShapes.forEach((el) => {
    if (el.getAttribute('data-export-bg') === 'true') return;

    const isGridLine = Boolean(el.closest('.recharts-cartesian-grid'));
    const isAxisLine =
      el.classList.contains('recharts-cartesian-axis-line') ||
      el.classList.contains('recharts-cartesian-axis-tick-line');

    if (isGridLine) {
      el.setAttribute('stroke', '#cbd5e1');
      return;
    }
    if (isAxisLine) {
      el.setAttribute('stroke', '#334155');
      return;
    }

    const stroke = normalizeColor(el.getAttribute('stroke'));
    if (stroke) {
      if (WHITE_BG_DATA_STROKE_MAP[stroke]) {
        el.setAttribute('stroke', WHITE_BG_DATA_STROKE_MAP[stroke]);
      } else if (
        stroke === '#94a3b8' ||
        stroke === '#cbd5e1' ||
        stroke === '#e2e8f0' ||
        stroke === '#f8fafc' ||
        stroke === '#64748b' ||
        stroke === '#334155' ||
        stroke === '#1e293b'
      ) {
        el.setAttribute('stroke', '#334155');
      }
    }

    const fill = normalizeColor(el.getAttribute('fill'));
    if (fill) {
      if (WHITE_BG_DATA_STROKE_MAP[fill]) {
        el.setAttribute('fill', WHITE_BG_DATA_STROKE_MAP[fill]);
      } else if (fill === '#0f172a' || fill === '#1e293b' || fill === '#0b1120') {
        // Dark-mode legend/dot backgrounds become crisp white on paper
        el.setAttribute('fill', '#ffffff');
      }
    }
  });
}

function findPrimarySvg(containerEl: HTMLElement): SVGSVGElement | null {
  return (
    containerEl.querySelector<SVGSVGElement>('.recharts-wrapper > svg.recharts-surface') ??
    containerEl.querySelector<SVGSVGElement>('.recharts-wrapper svg.recharts-surface') ??
    containerEl.querySelector<SVGSVGElement>('.recharts-wrapper svg') ??
    containerEl.querySelector<SVGSVGElement>('svg')
  );
}

export interface ExportPngOptions {
  whiteBackground?: boolean;
  title?: string;
  scale?: number;
}

/**
 * Serializes the chart SVG inside `containerEl` onto a high-resolution offscreen canvas
 * (default 3x scale, white publication background for Word/LaTeX) and downloads as PNG.
 */
export async function exportChartToPng(
  containerEl: HTMLElement | null,
  filename: string,
  options?: ExportPngOptions
): Promise<void> {
  if (!containerEl) return;

  const sourceSvg = findPrimarySvg(containerEl);
  if (!sourceSvg) return;

  const whiteBg = options?.whiteBackground !== false;
  const scale = options?.scale ?? 3;
  const title = options?.title?.trim();

  const rect = sourceSvg.getBoundingClientRect();
  const attrW = Number(sourceSvg.getAttribute('width')) || 0;
  const attrH = Number(sourceSvg.getAttribute('height')) || 0;
  const width = Math.max(1, Math.round(rect.width || attrW || 720));
  const height = Math.max(1, Math.round(rect.height || attrH || 320));

  const cloned = sourceSvg.cloneNode(true) as SVGSVGElement;
  cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  cloned.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  cloned.setAttribute('width', String(width));
  cloned.setAttribute('height', String(height));
  if (!cloned.getAttribute('viewBox')) {
    cloned.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }

  const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bgRect.setAttribute('x', '0');
  bgRect.setAttribute('y', '0');
  bgRect.setAttribute('width', String(width));
  bgRect.setAttribute('height', String(height));
  bgRect.setAttribute('fill', whiteBg ? '#ffffff' : '#0b1120');
  bgRect.setAttribute('data-export-bg', 'true');
  cloned.insertBefore(bgRect, cloned.firstChild);

  if (whiteBg) {
    remapSvgForWhitePaper(cloned);
  }

  const serializer = new XMLSerializer();
  const svgMarkup = serializer.serializeToString(cloned);
  const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = (err) => reject(err);
      image.src = svgUrl;
    });

    const headerHeight = title ? 38 : 0;
    const padX = 16;
    const padBottom = 12;
    const totalW = width + padX * 2;
    const totalH = height + headerHeight + padBottom;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(totalW * scale);
    canvas.height = Math.round(totalH * scale);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(scale, scale);
    ctx.fillStyle = whiteBg ? '#ffffff' : '#0b1120';
    ctx.fillRect(0, 0, totalW, totalH);

    if (title) {
      ctx.fillStyle = whiteBg ? '#0f172a' : '#f8fafc';
      ctx.font = '600 14px Inter, system-ui, -apple-system, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, padX, headerHeight / 2 + 2);
    }

    ctx.drawImage(img, padX, headerHeight, width, height);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/png')
    );
    if (!pngBlob) return;

    const safeName = filename.endsWith('.png') ? filename : `${filename}.png`;
    triggerBlobDownload(pngBlob, safeName);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
