// Pure SVG chart generation — no external dependencies, zero side effects

export interface ChartData {
  label: string;
  value: number;
  color?: string;
}

export interface ChartOptions {
  title: string;
  width?: number;
  height?: number;
  showValues?: boolean;
}

export interface TimelineEvent {
  year: string;
  label: string;
  description?: string;
}

const PALETTE = {
  bg: "#EBEBEB",
  darkGreen: "#1A5C3A",
  midGreen: "#6AAE84",
  lightGreen: "#C8DDD0",
  tan: "#C4B48E",
  gray: "#6B7280",
  lightGray: "#D1D5DB",
  text: "#1F2937",
  subtext: "#6B7280",
};

const DEFAULT_COLORS = [
  PALETTE.darkGreen,
  PALETTE.midGreen,
  PALETTE.tan,
  PALETTE.lightGreen,
  "#8B9E6E",
  "#A8C4B0",
  "#D4A96A",
  "#4A8A62",
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatValue(value: number): string {
  // Handle raw large numbers (legacy path)
  if (value >= 1_000_000_000_000)
    return `$${(value / 1_000_000_000_000).toFixed(1)}T`;
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(1)}B`;
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 10_000) return `${(value / 1_000).toFixed(1)}K`;
  // Display-scale numbers: show clean decimal
  if (Number.isInteger(value)) return value.toLocaleString();
  return value.toFixed(1);
}

function svgHeader(width: number, height: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="system-ui, -apple-system, sans-serif">`;
}

function svgBackground(width: number, height: number): string {
  return `<rect width="${width}" height="${height}" fill="${PALETTE.bg}" rx="8"/>`;
}

function svgTitle(title: string, width: number): string {
  return `<text x="${width / 2}" y="28" text-anchor="middle" font-size="15" font-weight="600" fill="${PALETTE.text}">${escapeXml(title)}</text>`;
}

// ── Bar Chart ────────────────────────────────────────────────────────────────

export function generateBarChart(
  data: ChartData[],
  options: ChartOptions,
  orientation: "horizontal" | "vertical" = "horizontal",
): string {
  const width = options.width ?? 800;
  const height = options.height ?? 400;
  const showValues = options.showValues ?? true;

  const paddingTop = 52;
  const paddingBottom = 40;
  const paddingLeft = orientation === "horizontal" ? 200 : 60;
  const paddingRight = 40;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const maxValue = Math.max(...data.map((d) => d.value)) || 1;

  const bars: string[] = [];

  if (orientation === "horizontal") {
    const barHeight = Math.min(36, (chartHeight / data.length) * 0.65);
    const gap = (chartHeight - barHeight * data.length) / (data.length + 1);

    data.forEach((item, i) => {
      const barColor = item.color ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length];
      const barWidth = (item.value / maxValue) * chartWidth;
      const y = paddingTop + gap * (i + 1) + barHeight * i;

      bars.push(
        `<rect x="${paddingLeft}" y="${y}" width="${barWidth.toFixed(1)}" height="${barHeight}" fill="${barColor}" rx="3"/>`,
      );
      bars.push(
        `<text x="${paddingLeft - 8}" y="${y + barHeight / 2 + 4}" text-anchor="end" font-size="12" fill="${PALETTE.text}">${escapeXml(item.label)}</text>`,
      );
      if (showValues) {
        bars.push(
          `<text x="${paddingLeft + barWidth + 6}" y="${y + barHeight / 2 + 4}" font-size="12" font-weight="600" fill="${PALETTE.text}">${escapeXml(formatValue(item.value))}</text>`,
        );
      }
    });

    // Axis line
    bars.push(
      `<line x1="${paddingLeft}" y1="${paddingTop}" x2="${paddingLeft}" y2="${paddingTop + chartHeight}" stroke="${PALETTE.lightGray}" stroke-width="1"/>`,
    );
  } else {
    const barWidth = Math.min(60, (chartWidth / data.length) * 0.65);
    const gap = (chartWidth - barWidth * data.length) / (data.length + 1);

    data.forEach((item, i) => {
      const barColor = item.color ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length];
      const barH = (item.value / maxValue) * chartHeight;
      const x = paddingLeft + gap * (i + 1) + barWidth * i;
      const y = paddingTop + chartHeight - barH;

      bars.push(
        `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth}" height="${barH.toFixed(1)}" fill="${barColor}" rx="3"/>`,
      );
      bars.push(
        `<text x="${x + barWidth / 2}" y="${paddingTop + chartHeight + 16}" text-anchor="middle" font-size="11" fill="${PALETTE.text}">${escapeXml(item.label)}</text>`,
      );
      if (showValues) {
        bars.push(
          `<text x="${x + barWidth / 2}" y="${y - 5}" text-anchor="middle" font-size="11" font-weight="600" fill="${PALETTE.text}">${escapeXml(formatValue(item.value))}</text>`,
        );
      }
    });

    // Baseline
    bars.push(
      `<line x1="${paddingLeft}" y1="${paddingTop + chartHeight}" x2="${paddingLeft + chartWidth}" y2="${paddingTop + chartHeight}" stroke="${PALETTE.lightGray}" stroke-width="1"/>`,
    );
  }

  return [
    svgHeader(width, height),
    svgBackground(width, height),
    svgTitle(options.title, width),
    ...bars,
    "</svg>",
  ].join("\n");
}

// ── Line Chart ───────────────────────────────────────────────────────────────

export function generateLineChart(
  data: ChartData[],
  options: ChartOptions,
): string {
  if (data.length === 0) return "";

  const width = options.width ?? 800;
  const height = options.height ?? 400;

  const paddingTop = 52;
  const paddingBottom = 50;
  const paddingLeft = 72;
  const paddingRight = 40;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const maxValue = Math.max(...data.map((d) => d.value));
  const minValue = 0;
  const valueRange = maxValue - minValue || 1;

  const pointX = (i: number) =>
    paddingLeft + (i / Math.max(data.length - 1, 1)) * chartWidth;
  const pointY = (v: number) =>
    paddingTop + chartHeight - ((v - minValue) / valueRange) * chartHeight;

  // Grid lines (5 horizontal)
  const gridLines: string[] = [];
  for (let g = 0; g <= 4; g++) {
    const val = minValue + (g / 4) * valueRange;
    const y = pointY(val);
    gridLines.push(
      `<line x1="${paddingLeft}" y1="${y.toFixed(1)}" x2="${paddingLeft + chartWidth}" y2="${y.toFixed(1)}" stroke="${PALETTE.lightGray}" stroke-width="1" stroke-dasharray="4,4"/>`,
    );
    gridLines.push(
      `<text x="${paddingLeft - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="${PALETTE.subtext}">${escapeXml(formatValue(val))}</text>`,
    );
  }

  // Area fill path
  const pathPoints = data.map(
    (d, i) => `${pointX(i).toFixed(1)},${pointY(d.value).toFixed(1)}`,
  );
  const areaPath = [
    `M ${pointX(0).toFixed(1)},${pointY(data[0].value).toFixed(1)}`,
    ...data
      .slice(1)
      .map(
        (d, i) => `L ${pointX(i + 1).toFixed(1)},${pointY(d.value).toFixed(1)}`,
      ),
    `L ${pointX(data.length - 1).toFixed(1)},${(paddingTop + chartHeight).toFixed(1)}`,
    `L ${pointX(0).toFixed(1)},${(paddingTop + chartHeight).toFixed(1)}`,
    "Z",
  ].join(" ");

  const linePath = [
    `M ${pathPoints[0]}`,
    ...pathPoints.slice(1).map((p) => `L ${p}`),
  ].join(" ");

  // X-axis labels
  const xLabels = data.map((d, i) => {
    const x = pointX(i);
    // Show every label if <= 8 items, else alternate
    if (data.length <= 8 || i % Math.ceil(data.length / 8) === 0) {
      return `<text x="${x.toFixed(1)}" y="${paddingTop + chartHeight + 20}" text-anchor="middle" font-size="11" fill="${PALETTE.subtext}">${escapeXml(d.label)}</text>`;
    }
    return "";
  });

  // Data points
  const dots = data.map((d, i) => {
    const x = pointX(i);
    const y = pointY(d.value);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${PALETTE.darkGreen}" stroke="${PALETTE.bg}" stroke-width="2"/>`;
  });

  return [
    svgHeader(width, height),
    svgBackground(width, height),
    svgTitle(options.title, width),
    ...gridLines,
    `<path d="${areaPath}" fill="${PALETTE.lightGreen}" opacity="0.5"/>`,
    `<path d="${linePath}" fill="none" stroke="${PALETTE.darkGreen}" stroke-width="2.5" stroke-linejoin="round"/>`,
    ...dots,
    ...xLabels,
    // Axes
    `<line x1="${paddingLeft}" y1="${paddingTop}" x2="${paddingLeft}" y2="${paddingTop + chartHeight}" stroke="${PALETTE.lightGray}" stroke-width="1"/>`,
    `<line x1="${paddingLeft}" y1="${paddingTop + chartHeight}" x2="${paddingLeft + chartWidth}" y2="${paddingTop + chartHeight}" stroke="${PALETTE.lightGray}" stroke-width="1"/>`,
    "</svg>",
  ].join("\n");
}

// ── Pie Chart ────────────────────────────────────────────────────────────────

export function generatePieChart(
  data: ChartData[],
  options: ChartOptions,
): string {
  const width = options.width ?? 800;
  const height = options.height ?? 400;

  const cx = (width * 0.38).toFixed(1);
  const cy = (height / 2 + 10).toFixed(1);
  const radius = Math.min(height * 0.38, 140);
  const innerRadius = radius * 0.48; // donut hole

  const total = data.reduce((sum, d) => sum + d.value, 0) || 1;

  let currentAngle = -Math.PI / 2;

  const slices: string[] = [];
  const legendItems: string[] = [];

  data.forEach((item, i) => {
    const sliceAngle = (item.value / total) * 2 * Math.PI;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sliceAngle;
    const midAngle = startAngle + sliceAngle / 2;

    const color = item.color ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length];

    const x1 = (parseFloat(cx) + radius * Math.cos(startAngle)).toFixed(2);
    const y1 = (parseFloat(cy) + radius * Math.sin(startAngle)).toFixed(2);
    const x2 = (parseFloat(cx) + radius * Math.cos(endAngle)).toFixed(2);
    const y2 = (parseFloat(cy) + radius * Math.sin(endAngle)).toFixed(2);
    const ix1 = (parseFloat(cx) + innerRadius * Math.cos(endAngle)).toFixed(2);
    const iy1 = (parseFloat(cy) + innerRadius * Math.sin(endAngle)).toFixed(2);
    const ix2 = (parseFloat(cx) + innerRadius * Math.cos(startAngle)).toFixed(
      2,
    );
    const iy2 = (parseFloat(cy) + innerRadius * Math.sin(startAngle)).toFixed(
      2,
    );
    const largeArc = sliceAngle > Math.PI ? 1 : 0;

    const pct = ((item.value / total) * 100).toFixed(1);
    const d = [
      `M ${ix2} ${iy2}`,
      `L ${x1} ${y1}`,
      `A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`,
      `L ${ix1} ${iy1}`,
      `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${ix2} ${iy2}`,
      "Z",
    ].join(" ");

    slices.push(`<path d="${d}" fill="${color}"/>`);

    // Percentage label inside slice (only if slice > 8%)
    if (sliceAngle / (2 * Math.PI) > 0.08) {
      const labelR = (radius + innerRadius) / 2;
      const lx = (parseFloat(cx) + labelR * Math.cos(midAngle)).toFixed(1);
      const ly = (parseFloat(cy) + labelR * Math.sin(midAngle) + 4).toFixed(1);
      slices.push(
        `<text x="${lx}" y="${ly}" text-anchor="middle" font-size="11" font-weight="600" fill="white">${pct}%</text>`,
      );
    }

    // Legend
    const legendX = width * 0.62;
    const legendY = 60 + i * 30;
    legendItems.push(
      `<rect x="${legendX}" y="${legendY - 10}" width="14" height="14" fill="${color}" rx="2"/>`,
    );
    legendItems.push(
      `<text x="${legendX + 20}" y="${legendY + 1}" font-size="12" fill="${PALETTE.text}">${escapeXml(item.label)}</text>`,
    );
    legendItems.push(
      `<text x="${width - 20}" y="${legendY + 1}" text-anchor="end" font-size="12" font-weight="600" fill="${PALETTE.subtext}">${pct}%</text>`,
    );

    currentAngle = endAngle;
  });

  return [
    svgHeader(width, height),
    svgBackground(width, height),
    svgTitle(options.title, width),
    ...slices,
    ...legendItems,
    "</svg>",
  ].join("\n");
}

// ── Timeline Chart ───────────────────────────────────────────────────────────

export function generateTimelineChart(
  events: TimelineEvent[],
  options: ChartOptions,
): string {
  const width = options.width ?? 800;
  const rowHeight = 56;
  const paddingTop = 52;
  const paddingBottom = 24;
  const height =
    options.height ?? paddingTop + events.length * rowHeight + paddingBottom;

  const axisX = 90;
  const dotX = axisX;
  const axisY1 = paddingTop + 8;
  const axisY2 = paddingTop + events.length * rowHeight - 8;

  const rows: string[] = [];

  events.forEach((ev, i) => {
    const y = paddingTop + i * rowHeight + rowHeight / 2;
    const dotColor = i % 2 === 0 ? PALETTE.darkGreen : PALETTE.midGreen;

    rows.push(`<circle cx="${dotX}" cy="${y}" r="6" fill="${dotColor}"/>`);
    rows.push(
      `<text x="${dotX - 12}" y="${y + 4}" text-anchor="end" font-size="12" font-weight="700" fill="${PALETTE.darkGreen}">${escapeXml(ev.year)}</text>`,
    );
    rows.push(
      `<text x="${dotX + 18}" y="${y - 4}" font-size="13" font-weight="600" fill="${PALETTE.text}">${escapeXml(ev.label)}</text>`,
    );
    if (ev.description) {
      rows.push(
        `<text x="${dotX + 18}" y="${y + 13}" font-size="11" fill="${PALETTE.subtext}">${escapeXml(ev.description)}</text>`,
      );
    }
    // Separator line between events
    if (i < events.length - 1) {
      rows.push(
        `<line x1="${dotX + 18}" y1="${y + 22}" x2="${width - 24}" y2="${y + 22}" stroke="${PALETTE.lightGray}" stroke-width="1"/>`,
      );
    }
  });

  return [
    svgHeader(width, height),
    svgBackground(width, height),
    svgTitle(options.title, width),
    // Vertical axis line
    `<line x1="${axisX}" y1="${axisY1}" x2="${axisX}" y2="${axisY2}" stroke="${PALETTE.lightGray}" stroke-width="2"/>`,
    ...rows,
    "</svg>",
  ].join("\n");
}

// ── Utility ──────────────────────────────────────────────────────────────────

export function svgToBase64DataUri(svg: string): string {
  const b64 = Buffer.from(svg, "utf-8").toString("base64");
  return `data:image/svg+xml;base64,${b64}`;
}
