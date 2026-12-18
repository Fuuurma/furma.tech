import {
  QUIET_ZONE_MODULES,
  evaluateScanCheck,
  formatModuleMm,
  type ScanCheckState,
} from "@/lib/qart-scan-check";

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function specNumber(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export function buildQArtPrintSheetSvg(state: ScanCheckState): string {
  const check = evaluateScanCheck(state.versionModules, state.printWidthMm);
  const width = check.printWidthMm;
  const inset = QUIET_ZONE_MODULES * check.moduleMm;
  const inner = width - inset * 2;

  const titleSize = width / 9;
  const bodySize = width / 22;
  const lineHeight = bodySize * 1.75;
  const titleGap = bodySize * 1.1;
  const lines = [
    `Print spec — ${width} × ${width} mm`,
    `Version ${check.versionModules} × ${check.versionModules} modules`,
    `${check.totalModules} modules including quiet zone`,
    `Module size: ${formatModuleMm(check.moduleMm)}`,
    `Quiet zone: ${QUIET_ZONE_MODULES} modules per side`,
    `Verdict: ${check.verdictLabel}`,
  ];
  const blockHeight = titleSize * 1.25 + titleGap + lines.length * lineHeight;
  const top = (width - blockHeight) / 2;
  const titleY = top + titleSize * 0.95;
  const bodyStart = titleY + titleSize * 0.35 + titleGap;

  const textLine = (content: string, size: number, baseline: number): string =>
    `  <text x="${specNumber(width / 2)}" y="${specNumber(baseline)}" ` +
    `text-anchor="middle" font-family="monospace" font-size="${specNumber(size)}" ` +
    `fill="#000000">${escapeXml(content)}</text>`;

  return (
    [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${width}mm" viewBox="0 0 ${width} ${width}">`,
      `  <title>QArt print spec</title>`,
      `  <rect x="0" y="0" width="${width}" height="${width}" fill="#ffffff" stroke="#000000" stroke-width="0.2"/>`,
      `  <rect x="${inset}" y="${inset}" width="${inner}" height="${inner}" fill="none" stroke="#000000" stroke-width="0.15" stroke-dasharray="0.8 0.4"/>`,
      textLine("QArt", titleSize, titleY),
      ...lines.map((line, index) =>
        textLine(line, bodySize, bodyStart + index * lineHeight),
      ),
      `</svg>`,
    ].join("\n") + "\n"
  );
}
