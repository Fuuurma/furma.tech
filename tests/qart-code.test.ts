import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BYTE_MODE_EC_M_CAPACITY,
  minimumVersionForBytes,
  utf8ByteLength,
  versionModulesFor,
} from "../src/lib/qart-own-text.ts";
import {
  QART_PRINT_WIDTHS_MM,
  QUIET_ZONE_MODULES,
  evaluateScanCheck,
} from "../src/lib/qart-scan-check.ts";
import { encodeQArtCode, renderQArtCodeSvg } from "../src/lib/qart-code.ts";

type Matrix = readonly (readonly boolean[])[];

const EC_M_BLOCKS: readonly (readonly [
  ecCodewords: number,
  groupOneBlocks: number,
  groupOneData: number,
  groupTwoBlocks: number,
  groupTwoData: number,
])[] = [
  [10, 1, 16, 0, 0],
  [16, 1, 28, 0, 0],
  [26, 1, 44, 0, 0],
  [18, 2, 32, 0, 0],
  [24, 2, 43, 0, 0],
  [16, 4, 27, 0, 0],
  [18, 4, 31, 0, 0],
  [22, 2, 38, 2, 39],
  [22, 3, 36, 2, 37],
  [26, 4, 43, 1, 44],
];

const TOTAL_CODEWORDS = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346];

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

const VERSION_INFORMATION: Readonly<Record<number, number>> = {
  7: 0x07c94,
  8: 0x085bc,
  9: 0x09a99,
  10: 0x0a4d3,
};

function gfMul(a: number, b: number): number {
  let product = 0;
  while (b > 0) {
    if (b & 1) product ^= a;
    b >>= 1;
    a <<= 1;
    if (a & 0x100) a ^= 0x11d;
  }
  return product;
}

function generatorPoly(degree: number): number[] {
  let poly = [1];
  let root = 1;
  for (let i = 0; i < degree; i += 1) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= gfMul(poly[j], root);
      next[j + 1] ^= poly[j];
    }
    poly = next;
    root = gfMul(root, 2);
  }
  return poly;
}

function rsRemainder(block: number[], ecCodewords: number): number[] {
  const generator = generatorPoly(ecCodewords);
  const work = [...block];
  for (let i = 0; i < work.length - ecCodewords; i += 1) {
    const factor = work[i];
    if (factor === 0) continue;
    for (let j = 0; j <= ecCodewords; j += 1) {
      work[i + j] ^= gfMul(generator[ecCodewords - j], factor);
    }
  }
  return work.slice(work.length - ecCodewords);
}

function bchRemainder(value: number, generator: number, degree: number): number {
  let remainder = value << degree;
  for (let bit = 31 - Math.clz32(remainder); bit >= degree; bit -= 1) {
    if (remainder & (1 << bit)) remainder ^= generator << (bit - degree);
  }
  return remainder;
}

function reservedMap(version: number): boolean[][] {
  const size = versionModulesFor(version);
  const reserved = Array.from({ length: size }, () =>
    new Array<boolean>(size).fill(false),
  );
  const mark = (row: number, col: number, rows: number, cols: number) => {
    for (let r = row; r < row + rows; r += 1) {
      for (let c = col; c < col + cols; c += 1) reserved[r][c] = true;
    }
  };
  mark(0, 0, 9, 9);
  mark(0, size - 8, 9, 8);
  mark(size - 8, 0, 8, 9);
  for (let i = 8; i < size - 8; i += 1) {
    reserved[6][i] = true;
    reserved[i][6] = true;
  }
  const centers = ALIGNMENT_CENTERS[version - 1];
  const last = centers.length - 1;
  centers.forEach((row, r) =>
    centers.forEach((col, c) => {
      const corner =
        (r === 0 && c === 0) ||
        (r === 0 && c === last) ||
        (r === last && c === 0);
      if (!corner) mark(row - 2, col - 2, 5, 5);
    }),
  );
  if (version >= 7) {
    mark(size - 11, 0, 3, 6);
    mark(0, size - 11, 6, 3);
  }
  return reserved;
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

function readFormat(matrix: Matrix, secondCopy: boolean): number {
  const size = matrix.length;
  let value = 0;
  for (let i = 0; i < 15; i += 1) {
    const dark = secondCopy
      ? i < 8
        ? matrix[8][size - 1 - i]
        : matrix[size - 15 + i][8]
      : i < 6
        ? matrix[i][8]
        : i === 6
          ? matrix[7][8]
          : i === 7
            ? matrix[8][8]
            : i === 8
              ? matrix[8][7]
              : matrix[8][14 - i];
    value |= (dark ? 1 : 0) << i;
  }
  return value;
}

function readVersionInformation(matrix: Matrix): number {
  const size = matrix.length;
  let value = 0;
  for (let i = 0; i < 18; i += 1) {
    const offset = size - 11 + (i % 3);
    const first = matrix[Math.floor(i / 3)][offset];
    const second = matrix[offset][Math.floor(i / 3)];
    assert.equal(second, first, `both version information copies agree at bit ${i}`);
    value |= (first ? 1 : 0) << i;
  }
  return value;
}

function readCodewords(matrix: Matrix, version: number, mask: number): number[] {
  const size = matrix.length;
  const reserved = reservedMap(version);
  const columns: number[] = [];
  for (let col = size - 1; col >= 0; col -= 1) {
    if (col !== 6) columns.push(col);
  }
  const bits: number[] = [];
  const wanted = TOTAL_CODEWORDS[version - 1] * 8;
  for (let strip = 0; strip * 2 < columns.length && bits.length < wanted; strip += 1) {
    for (let step = 0; step < size && bits.length < wanted; step += 1) {
      const row = strip % 2 === 0 ? size - 1 - step : step;
      for (const col of columns.slice(strip * 2, strip * 2 + 2)) {
        if (reserved[row][col] || bits.length >= wanted) continue;
        let dark = matrix[row][col];
        if (maskInverts(mask, row, col)) dark = !dark;
        bits.push(dark ? 1 : 0);
      }
    }
  }
  assert.equal(bits.length, wanted, "the zigzag read fills every codeword bit");
  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let value = 0;
    for (let j = 0; j < 8; j += 1) value = (value << 1) | bits[i + j];
    codewords.push(value);
  }
  return codewords;
}

function deinterleave(codewords: number[], version: number) {
  const [ecCodewords, oneBlocks, oneData, twoBlocks, twoData] =
    EC_M_BLOCKS[version - 1];
  const lengths = [
    ...new Array<number>(oneBlocks).fill(oneData),
    ...new Array<number>(twoBlocks).fill(twoData),
  ];
  const data = lengths.map(() => [] as number[]);
  const ecc = lengths.map(() => [] as number[]);
  let cursor = 0;
  for (let k = 0; k < Math.max(...lengths); k += 1) {
    for (let b = 0; b < lengths.length; b += 1) {
      if (k < lengths[b]) data[b].push(codewords[cursor++]);
    }
  }
  for (let k = 0; k < ecCodewords; k += 1) {
    for (let b = 0; b < lengths.length; b += 1) ecc[b].push(codewords[cursor++]);
  }
  assert.equal(cursor, codewords.length, "interleaving consumed every codeword");
  return { data, ecc, ecCodewords, lengths };
}

function decodeBytes(data: number[], version: number): Uint8Array {
  const bits: number[] = [];
  for (const codeword of data) {
    for (let j = 7; j >= 0; j -= 1) bits.push((codeword >>> j) & 1);
  }
  const take = (count: number): number => {
    let value = 0;
    for (let i = 0; i < count; i += 1) value = (value << 1) | bits.shift()!;
    return value;
  };
  assert.equal(take(4), 0b0100, "byte mode indicator");
  const count = take(version <= 9 ? 8 : 16);
  const bytes = new Uint8Array(count);
  for (let i = 0; i < count; i += 1) bytes[i] = take(8);
  return bytes;
}

function encoded(text: string) {
  const result = encodeQArtCode(text);
  assert.equal(result.kind, "encoded", text.slice(0, 20));
  if (result.kind !== "encoded") throw new Error("unreachable");
  return result;
}

function assertScannableSymbol(text: string) {
  const result = encoded(text);
  const { version, matrix } = result;
  const size = versionModulesFor(version);
  assert.equal(matrix.length, size, `${text.slice(0, 20)}: rows`);
  assert.ok(matrix.every((row) => row.length === size), `${text.slice(0, 20)}: columns`);

  const first = readFormat(matrix, false);
  assert.equal(first, readFormat(matrix, true), "both format copies agree");
  const format = first ^ 0x5412;
  assert.equal(format >>> 13, 0b00, "error correction level M");
  assert.equal(
    bchRemainder(format >>> 10, 0x537, 10),
    format & 0x3ff,
    "format information carries a valid BCH code",
  );
  const mask = (format >>> 10) & 7;
  assert.equal(result.mask, mask, "the reported mask is the one in the format information");

  if (version >= 7) {
    const information = readVersionInformation(matrix);
    assert.equal(information >>> 12, version, "version information names the version");
    assert.equal(
      bchRemainder(version, 0x1f25, 12),
      information & 0xfff,
      "version information carries a valid Golay code",
    );
    assert.equal(information, VERSION_INFORMATION[version]);
  }

  const { data, ecc, ecCodewords, lengths } = deinterleave(
    readCodewords(matrix, version, mask),
    version,
  );
  const bytes = decodeBytes(data.flat(), version);
  assert.deepEqual([...bytes], [...new TextEncoder().encode(text)], `${text.slice(0, 20)}: payload`);
  assert.equal(
    data.flat().length,
    lengths.reduce((sum, length) => sum + length, 0),
  );
  data.forEach((block, index) => {
    assert.equal(
      rsRemainder([...block, ...ecc[index]], ecCodewords).every((value) => value === 0),
      true,
      `block ${index} divides by the Reed-Solomon generator`,
    );
  });
  return { ...result, lengths };
}

function printableText(length: number): string {
  let state = (length * 2654435761) >>> 0;
  const chars: string[] = [];
  for (let i = 0; i < length; i += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    chars.push(String.fromCharCode(32 + (state >>> 16) % 95));
  }
  return chars.join("");
}

test("HELLO WORLD at version 1-M begins with the pinned data codewords", () => {
  const { version, matrix, mask } = assertScannableSymbol("HELLO WORLD");
  assert.equal(version, 1);
  assert.equal(mask, 4);
  const codewords = readCodewords(matrix, version, mask);
  assert.deepEqual(codewords.slice(0, 16), [
    0x40, 0xb4, 0x84, 0x54, 0xc4, 0xc4, 0xf2, 0x05, 0x74, 0xf5, 0x24, 0xc4, 0x40, 0xec,
    0x11, 0xec,
  ]);
  assert.equal(codewords.length, 26);
});

test("multi-byte UTF-8 and every block shape round-trip through the matrix", () => {
  const texts = [
    "furma.tech",
    "QÄrt 🙂",
    "õ".repeat(14),
    "日本語テキスト",
    "🙂".repeat(26),
    "x".repeat(62),
    "x".repeat(106),
    "x".repeat(122),
    "x".repeat(152),
    "x".repeat(180),
    "x".repeat(213),
  ];
  for (const text of texts) {
    const result = assertScannableSymbol(text);
    const minimum = minimumVersionForBytes(utf8ByteLength(text));
    assert.deepEqual(minimum, { kind: "version", version: result.version });
  }
  assert.equal(encoded("x".repeat(152)).version, 8);
  assert.equal(assertScannableSymbol("x".repeat(152)).lengths.join(","), "38,38,39,39");
  assert.equal(assertScannableSymbol("x".repeat(213)).lengths.join(","), "43,43,43,43,44");
  assert.equal(assertScannableSymbol("x".repeat(62)).lengths.join(","), "32,32");
});

test("every byte length from 1 to the version-10 capacity decodes back to itself", () => {
  const masks = new Map<number, number>();
  for (let length = 1; length <= 213; length += 1) {
    const result = assertScannableSymbol(printableText(length));
    masks.set(result.mask, (masks.get(result.mask) ?? 0) + 1);
  }
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7].map((mask) => masks.get(mask) ?? 0),
    [11, 10, 79, 33, 30, 11, 32, 7],
  );
  assert.equal([...masks.keys()].length, 8, "every ISO mask wins for some text");
});

test("finder, separator, timing, alignment and dark modules sit where ISO puts them", () => {
  for (const version of [1, 2, 7, 10]) {
    const { matrix } = assertScannableSymbol("x".repeat(BYTE_MODE_EC_M_CAPACITY[version - 1]));
    const size = matrix.length;
    for (const [top, left] of [
      [0, 0],
      [0, size - 7],
      [size - 7, 0],
    ]) {
      for (let r = -1; r <= 7; r += 1) {
        for (let c = -1; c <= 7; c += 1) {
          const row = top + r;
          const col = left + c;
          if (row < 0 || col < 0 || row >= size || col >= size) continue;
          const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
          const dark = ring <= 1 || ring === 3;
          assert.equal(matrix[row][col], dark, `v${version} finder at ${row},${col}`);
        }
      }
    }
    for (let i = 8; i < size - 8; i += 1) {
      assert.equal(matrix[6][i], i % 2 === 0, `v${version} timing row at ${i}`);
      assert.equal(matrix[i][6], i % 2 === 0, `v${version} timing column at ${i}`);
    }
    assert.equal(matrix[4 * version + 9][8], true, `v${version} dark module`);
    const centers = ALIGNMENT_CENTERS[version - 1];
    const last = centers.length - 1;
    centers.forEach((centerRow, r) =>
      centers.forEach((centerCol, c) => {
        const corner =
          (r === 0 && c === 0) || (r === 0 && c === last) || (r === last && c === 0);
        if (corner) return;
        for (let dr = -2; dr <= 2; dr += 1) {
          for (let dc = -2; dc <= 2; dc += 1) {
            const ring = Math.max(Math.abs(dr), Math.abs(dc));
            assert.equal(
              matrix[centerRow + dr][centerCol + dc],
              ring !== 1,
              `v${version} alignment at ${centerRow + dr},${centerCol + dc}`,
            );
          }
        }
      }),
    );
  }
});

test("empty and over-capacity text are refused with a typed result, never a matrix", () => {
  assert.deepEqual(encodeQArtCode(""), { kind: "empty" });
  assert.deepEqual(encodeQArtCode("x".repeat(214)), {
    kind: "too-long",
    bytes: 214,
    maxBytes: 213,
  });
  assert.deepEqual(encodeQArtCode("õ".repeat(107)), {
    kind: "too-long",
    bytes: 214,
    maxBytes: 213,
  });
  assert.deepEqual(encodeQArtCode("🙂".repeat(54)), {
    kind: "too-long",
    bytes: 216,
    maxBytes: 213,
  });
  assert.equal("matrix" in encodeQArtCode(""), false);
  assert.equal("matrix" in encodeQArtCode("x".repeat(214)), false);
  assert.equal(encoded("x".repeat(213)).version, 10);
});

function darkModulesFromPath(svg: string, size: number): boolean[][] {
  const path = svg.match(/<path[^>]*\sd="([^"]*)"/)?.[1];
  assert.ok(path, "the svg carries one path of modules");
  const dark = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  for (const segment of path.matchAll(/M(-?\d+) (-?\d+)h(\d+)v1h-\d+z/g)) {
    const [x, y, width] = [Number(segment[1]), Number(segment[2]), Number(segment[3])];
    assert.ok(x >= 0 && y >= 0 && x + width <= size && y < size, `segment ${segment[0]}`);
    for (let c = x; c < x + width; c += 1) {
      assert.equal(dark[y][c], false, "no segment paints a module twice");
      dark[y][c] = true;
    }
  }
  return dark;
}

test("the svg is a standalone code at the chosen width with a four-module quiet zone", () => {
  const code = encoded("Hello, QArt");
  const size = code.versionModules + QUIET_ZONE_MODULES * 2;
  for (const printWidthMm of QART_PRINT_WIDTHS_MM) {
    const svg = renderQArtCodeSvg(code, printWidthMm);
    const check = evaluateScanCheck(code.versionModules, printWidthMm);
    assert.match(
      svg,
      new RegExp(
        `^<svg xmlns="http://www\\.w3\\.org/2000/svg" width="${printWidthMm}mm" height="${printWidthMm}mm" viewBox="0 0 ${size} ${size}"`,
      ),
    );
    assert.match(
      svg,
      new RegExp(`<rect x="0" y="0" width="${size}" height="${size}" fill="#ffffff"/>`),
    );
    assert.match(svg, /<path fill="#000000" d="M\d+ \d+h\d+v1h-\d+z/);
    assert.ok(svg.includes(check.statement), "the svg states the scan-check verdict");
    assert.ok(svg.endsWith("</svg>\n"), "the document closes cleanly");
    const painted = darkModulesFromPath(svg, size);
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        const inside =
          r >= QUIET_ZONE_MODULES &&
          r < QUIET_ZONE_MODULES + code.versionModules &&
          c >= QUIET_ZONE_MODULES &&
          c < QUIET_ZONE_MODULES + code.versionModules;
        const expected = inside && code.matrix[r - QUIET_ZONE_MODULES][c - QUIET_ZONE_MODULES];
        assert.equal(painted[r][c], expected, `module ${r},${c} at ${printWidthMm} mm`);
      }
    }
  }
});

test("the svg escapes the verdict statement it quotes", () => {
  const code = encoded("x".repeat(62));
  assert.equal(code.version, 4);
  assert.equal(evaluateScanCheck(code.versionModules, 40.9).statement.includes("<"), true);
  const svg = renderQArtCodeSvg(code, 40.9);
  assert.match(svg, /&lt; 1\.00 mm/);
  assert.doesNotMatch(svg, /< 1\.00 mm/);
  assert.doesNotMatch(svg, /&(?!lt;|gt;|quot;|amp;)/);
});
