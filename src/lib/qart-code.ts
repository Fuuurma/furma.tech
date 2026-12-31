import {
  BYTE_MODE_EC_M_CAPACITY,
  minimumVersionForBytes,
  versionModulesFor,
} from "./qart-own-text.ts";
import { QUIET_ZONE_MODULES, evaluateScanCheck } from "./qart-scan-check.ts";

const BYTE_MODE_INDICATOR = 0b0100;
const EC_LEVEL_M = 0b00;
const TERMINATOR_LENGTH = 4;
const SHORT_COUNT_MAX_VERSION = 9;
const PAD_CODEWORDS = [0xec, 0x11] as const;
const MASK_COUNT = 8;
const GF_PRIMITIVE_POLYNOMIAL = 0x11d;
const FORMAT_GENERATOR = 0x537;
const FORMAT_MASK = 0x5412;
const VERSION_GENERATOR = 0x1f25;
const VERSION_INFORMATION_MIN_VERSION = 7;
const PENALTY_RUN = 3;
const PENALTY_BLOCK = 3;
const PENALTY_FINDER_LIKE = 40;
const PENALTY_BALANCE = 10;

interface EcMBlocks {
  readonly ecCodewords: number;
  readonly groupOneBlocks: number;
  readonly groupOneData: number;
  readonly groupTwoBlocks: number;
  readonly groupTwoData: number;
}

const EC_M_BLOCKS: readonly EcMBlocks[] = [
  { ecCodewords: 10, groupOneBlocks: 1, groupOneData: 16, groupTwoBlocks: 0, groupTwoData: 0 },
  { ecCodewords: 16, groupOneBlocks: 1, groupOneData: 28, groupTwoBlocks: 0, groupTwoData: 0 },
  { ecCodewords: 26, groupOneBlocks: 1, groupOneData: 44, groupTwoBlocks: 0, groupTwoData: 0 },
  { ecCodewords: 18, groupOneBlocks: 2, groupOneData: 32, groupTwoBlocks: 0, groupTwoData: 0 },
  { ecCodewords: 24, groupOneBlocks: 2, groupOneData: 43, groupTwoBlocks: 0, groupTwoData: 0 },
  { ecCodewords: 16, groupOneBlocks: 4, groupOneData: 27, groupTwoBlocks: 0, groupTwoData: 0 },
  { ecCodewords: 18, groupOneBlocks: 4, groupOneData: 31, groupTwoBlocks: 0, groupTwoData: 0 },
  { ecCodewords: 22, groupOneBlocks: 2, groupOneData: 38, groupTwoBlocks: 2, groupTwoData: 39 },
  { ecCodewords: 22, groupOneBlocks: 3, groupOneData: 36, groupTwoBlocks: 2, groupTwoData: 37 },
  { ecCodewords: 26, groupOneBlocks: 4, groupOneData: 43, groupTwoBlocks: 1, groupTwoData: 44 },
];

const ALIGNMENT_CENTERS: readonly (readonly number[])[] = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];

export type QrMatrix = readonly (readonly boolean[])[];

export interface QrEncodedCode {
  readonly kind: "encoded";
  readonly version: number;
  readonly versionModules: number;
  readonly mask: number;
  readonly matrix: QrMatrix;
}

export type QrCodeRejected =
  | { readonly kind: "empty" }
  | { readonly kind: "too-long"; readonly bytes: number; readonly maxBytes: number };

export type QrCodeResult = QrEncodedCode | QrCodeRejected;

const GF_EXP = new Uint8Array(510);
const GF_LOG = new Uint8Array(256);

function buildGaloisField(): void {
  let value = 1;
  for (let exponent = 0; exponent < 255; exponent += 1) {
    GF_EXP[exponent] = value;
    GF_LOG[value] = exponent;
    value <<= 1;
    if (value & 0x100) value ^= GF_PRIMITIVE_POLYNOMIAL;
  }
  for (let exponent = 255; exponent < GF_EXP.length; exponent += 1) {
    GF_EXP[exponent] = GF_EXP[exponent - 255];
  }
}

buildGaloisField();

function gfMultiply(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

const divisors = new Map<number, readonly number[]>();

function rsDivisor(degree: number): readonly number[] {
  const cached = divisors.get(degree);
  if (cached !== undefined) return cached;
  const coefficients = new Array<number>(degree).fill(0);
  coefficients[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i += 1) {
    for (let j = 0; j < degree; j += 1) {
      coefficients[j] = gfMultiply(coefficients[j], root);
      if (j + 1 < degree) coefficients[j] ^= coefficients[j + 1];
    }
    root = gfMultiply(root, 2);
  }
  divisors.set(degree, coefficients);
  return coefficients;
}

function rsRemainder(data: readonly number[], degree: number): number[] {
  const divisor = rsDivisor(degree);
  const remainder = new Array<number>(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ remainder[0];
    remainder.shift();
    remainder.push(0);
    for (let i = 0; i < degree; i += 1) {
      remainder[i] ^= gfMultiply(divisor[i], factor);
    }
  }
  return remainder;
}

function dataCodewords(
  bytes: Uint8Array,
  version: number,
  capacity: number,
): number[] {
  const bits: number[] = [];
  const push = (value: number, length: number): void => {
    for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
  };
  push(BYTE_MODE_INDICATOR, 4);
  push(bytes.length, version <= SHORT_COUNT_MAX_VERSION ? 8 : 16);
  for (const byte of bytes) push(byte, 8);
  push(0, Math.min(TERMINATOR_LENGTH, capacity * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let value = 0;
    for (let j = 0; j < 8; j += 1) value = (value << 1) | bits[i + j];
    codewords.push(value);
  }
  for (let i = 0; codewords.length < capacity; i += 1) {
    codewords.push(PAD_CODEWORDS[i % 2]);
  }
  return codewords;
}

function splitBlocks(codewords: readonly number[], blocks: EcMBlocks): number[][] {
  const lengths = [
    ...new Array<number>(blocks.groupOneBlocks).fill(blocks.groupOneData),
    ...new Array<number>(blocks.groupTwoBlocks).fill(blocks.groupTwoData),
  ];
  const split: number[][] = [];
  let cursor = 0;
  for (const length of lengths) {
    split.push(codewords.slice(cursor, cursor + length));
    cursor += length;
  }
  return split;
}

function interleave(data: readonly (readonly number[])[], ecc: readonly (readonly number[])[]): number[] {
  const interleaved: number[] = [];
  const longest = Math.max(...data.map((block) => block.length));
  for (let i = 0; i < longest; i += 1) {
    for (const block of data) {
      if (i < block.length) interleaved.push(block[i]);
    }
  }
  for (let i = 0; i < ecc[0].length; i += 1) {
    for (const block of ecc) interleaved.push(block[i]);
  }
  return interleaved;
}

interface Grid {
  readonly modules: boolean[][];
  readonly reserved: boolean[][];
}

function createGrid(size: number): Grid {
  return {
    modules: Array.from({ length: size }, () => new Array<boolean>(size).fill(false)),
    reserved: Array.from({ length: size }, () => new Array<boolean>(size).fill(false)),
  };
}

function setFunctionModule(grid: Grid, row: number, col: number, dark: boolean): void {
  grid.modules[row][col] = dark;
  grid.reserved[row][col] = true;
}

function drawFinder(grid: Grid, centreRow: number, centreCol: number): void {
  const size = grid.modules.length;
  for (let dr = -4; dr <= 4; dr += 1) {
    for (let dc = -4; dc <= 4; dc += 1) {
      const row = centreRow + dr;
      const col = centreCol + dc;
      if (row < 0 || col < 0 || row >= size || col >= size) continue;
      const ring = Math.max(Math.abs(dr), Math.abs(dc));
      setFunctionModule(grid, row, col, ring !== 2 && ring !== 4);
    }
  }
}

function drawAlignment(grid: Grid, centreRow: number, centreCol: number): void {
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const ring = Math.max(Math.abs(dr), Math.abs(dc));
      setFunctionModule(grid, centreRow + dr, centreCol + dc, ring !== 1);
    }
  }
}

function formatBits(mask: number): number {
  const data = (EC_LEVEL_M << 3) | mask;
  let remainder = data;
  for (let i = 0; i < 10; i += 1) {
    remainder = (remainder << 1) ^ ((remainder >>> 9) * FORMAT_GENERATOR);
  }
  return ((data << 10) | remainder) ^ FORMAT_MASK;
}

function drawFormat(grid: Grid, mask: number): void {
  const size = grid.modules.length;
  const bits = formatBits(mask);
  for (let i = 0; i <= 5; i += 1) setFunctionModule(grid, i, 8, ((bits >>> i) & 1) === 1);
  setFunctionModule(grid, 7, 8, ((bits >>> 6) & 1) === 1);
  setFunctionModule(grid, 8, 8, ((bits >>> 7) & 1) === 1);
  setFunctionModule(grid, 8, 7, ((bits >>> 8) & 1) === 1);
  for (let i = 9; i < 15; i += 1) {
    setFunctionModule(grid, 8, 14 - i, ((bits >>> i) & 1) === 1);
  }
  for (let i = 0; i < 8; i += 1) {
    setFunctionModule(grid, 8, size - 1 - i, ((bits >>> i) & 1) === 1);
  }
  for (let i = 8; i < 15; i += 1) {
    setFunctionModule(grid, size - 15 + i, 8, ((bits >>> i) & 1) === 1);
  }
  setFunctionModule(grid, size - 8, 8, true);
}

function drawVersionInformation(grid: Grid, version: number): void {
  const size = grid.modules.length;
  let remainder = version;
  for (let i = 0; i < 12; i += 1) {
    remainder = (remainder << 1) ^ ((remainder >>> 11) * VERSION_GENERATOR);
  }
  const bits = (version << 12) | remainder;
  for (let i = 0; i < 18; i += 1) {
    const dark = ((bits >>> i) & 1) === 1;
    const a = size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    setFunctionModule(grid, b, a, dark);
    setFunctionModule(grid, a, b, dark);
  }
}

function drawFunctionPatterns(grid: Grid, version: number): void {
  const size = grid.modules.length;
  for (let i = 0; i < size; i += 1) {
    setFunctionModule(grid, 6, i, i % 2 === 0);
    setFunctionModule(grid, i, 6, i % 2 === 0);
  }
  drawFinder(grid, 3, 3);
  drawFinder(grid, 3, size - 4);
  drawFinder(grid, size - 4, 3);
  const centers = ALIGNMENT_CENTERS[version - 1];
  const last = centers.length - 1;
  centers.forEach((centreRow, r) =>
    centers.forEach((centreCol, c) => {
      const corner =
        (r === 0 && c === 0) || (r === 0 && c === last) || (r === last && c === 0);
      if (!corner) drawAlignment(grid, centreRow, centreCol);
    }),
  );
  drawFormat(grid, 0);
  if (version >= VERSION_INFORMATION_MIN_VERSION) {
    drawVersionInformation(grid, version);
  }
}

function placeCodewords(grid: Grid, codewords: readonly number[]): void {
  const size = grid.modules.length;
  const totalBits = codewords.length * 8;
  let bit = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step += 1) {
      for (let offset = 0; offset < 2; offset += 1) {
        const col = right - offset;
        const row = ((right + 1) & 2) === 0 ? size - 1 - step : step;
        if (grid.reserved[row][col] || bit >= totalBits) continue;
        grid.modules[row][col] = ((codewords[bit >>> 3] >>> (7 - (bit & 7))) & 1) === 1;
        bit += 1;
      }
    }
  }
}

function maskInverts(mask: number, row: number, col: number): boolean {
  switch (mask) {
    case 0:
      return (row + col) % 2 === 0;
    case 1:
      return row % 2 === 0;
    case 2:
      return col % 3 === 0;
    case 3:
      return (row + col) % 3 === 0;
    case 4:
      return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5:
      return ((row * col) % 2) + ((row * col) % 3) === 0;
    case 6:
      return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
    default:
      return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
  }
}

function applyMask(grid: Grid, modules: boolean[][], mask: number): void {
  const size = grid.modules.length;
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (!grid.reserved[row][col] && maskInverts(mask, row, col)) {
        modules[row][col] = !modules[row][col];
      }
    }
  }
}

function lightRun(line: readonly boolean[], start: number, end: number): boolean {
  if (start < 0 || end > line.length) return false;
  for (let index = start; index < end; index += 1) {
    if (line[index]) return false;
  }
  return true;
}

function finderLikePatterns(line: readonly boolean[]): number {
  let count = 0;
  for (let start = 0; start + 7 <= line.length; start += 1) {
    const core =
      line[start] &&
      !line[start + 1] &&
      line[start + 2] &&
      line[start + 3] &&
      line[start + 4] &&
      !line[start + 5] &&
      line[start + 6];
    if (
      core &&
      (lightRun(line, start - 4, start) ||
        lightRun(line, start + 7, start + 11))
    ) {
      count += 1;
    }
  }
  return count;
}

function linePenalty(line: readonly boolean[]): number {
  let score = 0;
  let runLength = 1;
  for (let index = 1; index <= line.length; index += 1) {
    if (index < line.length && line[index] === line[index - 1]) {
      runLength += 1;
    } else {
      if (runLength >= 5) score += PENALTY_RUN + (runLength - 5);
      runLength = 1;
    }
  }
  return score + finderLikePatterns(line) * PENALTY_FINDER_LIKE;
}

function penaltyScore(modules: readonly (readonly boolean[])[]): number {
  const size = modules.length;
  let score = 0;
  for (let row = 0; row < size; row += 1) {
    score += linePenalty(modules[row]);
  }
  for (let col = 0; col < size; col += 1) {
    score += linePenalty(modules.map((line) => line[col]));
  }
  for (let row = 0; row < size - 1; row += 1) {
    for (let col = 0; col < size - 1; col += 1) {
      const dark = modules[row][col];
      if (
        dark === modules[row][col + 1] &&
        dark === modules[row + 1][col] &&
        dark === modules[row + 1][col + 1]
      ) {
        score += PENALTY_BLOCK;
      }
    }
  }
  let darkCount = 0;
  for (const line of modules) {
    for (const dark of line) {
      if (dark) darkCount += 1;
    }
  }
  const total = size * size;
  const imbalance = Math.floor(Math.abs(darkCount * 20 - total * 10) / total);
  return score + imbalance * PENALTY_BALANCE;
}

function buildMatrix(
  version: number,
  codewords: readonly number[],
): { matrix: QrMatrix; mask: number } {
  const base = createGrid(versionModulesFor(version));
  drawFunctionPatterns(base, version);
  placeCodewords(base, codewords);
  let best: QrMatrix | null = null;
  let bestMask = -1;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let mask = 0; mask < MASK_COUNT; mask += 1) {
    const candidate: Grid = {
      modules: base.modules.map((row) => [...row]),
      reserved: base.reserved,
    };
    applyMask(base, candidate.modules, mask);
    drawFormat(candidate, mask);
    const score = penaltyScore(candidate.modules);
    if (score < bestScore) {
      best = candidate.modules;
      bestMask = mask;
      bestScore = score;
    }
  }
  if (best === null) throw new Error("QArt code: no mask scored");
  return { matrix: best, mask: bestMask };
}

export function encodeQArtCode(text: string): QrCodeResult {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length === 0) return { kind: "empty" };
  const minimum = minimumVersionForBytes(bytes.length);
  if (minimum.kind === "too-long") {
    return {
      kind: "too-long",
      bytes: bytes.length,
      maxBytes: BYTE_MODE_EC_M_CAPACITY[BYTE_MODE_EC_M_CAPACITY.length - 1],
    };
  }
  const version = minimum.version;
  const blocks = EC_M_BLOCKS[version - 1];
  const capacity =
    blocks.groupOneBlocks * blocks.groupOneData +
    blocks.groupTwoBlocks * blocks.groupTwoData;
  const data = splitBlocks(dataCodewords(bytes, version, capacity), blocks);
  const ecc = data.map((block) => rsRemainder(block, blocks.ecCodewords));
  const { matrix, mask } = buildMatrix(version, interleave(data, ecc));
  return { kind: "encoded", version, versionModules: versionModulesFor(version), mask, matrix };
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderQArtCodeSvg(code: QrEncodedCode, printWidthMm: number): string {
  const check = evaluateScanCheck(code.versionModules, printWidthMm);
  const total = check.totalModules;
  const runs: string[] = [];
  code.matrix.forEach((row, rowIndex) => {
    let start = -1;
    for (let col = 0; col <= row.length; col += 1) {
      const dark = col < row.length && row[col];
      if (dark && start === -1) start = col;
      if (!dark && start !== -1) {
        const width = col - start;
        const x = QUIET_ZONE_MODULES + start;
        const y = QUIET_ZONE_MODULES + rowIndex;
        runs.push(`M${x} ${y}h${width}v1h-${width}z`);
        start = -1;
      }
    }
  });
  return (
    [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${check.printWidthMm}mm" height="${check.printWidthMm}mm" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges">`,
      `  <title>QArt QR code, version ${code.version}</title>`,
      `  <desc>${escapeXml(check.statement)}</desc>`,
      `  <rect x="0" y="0" width="${total}" height="${total}" fill="#ffffff"/>`,
      `  <path fill="#000000" d="${runs.join("")}"/>`,
      "</svg>",
    ].join("\n") + "\n"
  );
}
