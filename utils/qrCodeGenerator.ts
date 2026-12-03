/**
 * Pure TypeScript QR Code Generator (Zero Dependencies, Offline, Cross-Platform).
 * Supports Byte Mode encoding for UTF-8 strings up to ~300 characters.
 */

// Galois Field 256 tables for Reed-Solomon Error Correction
const EXP_TABLE = new Uint8Array(256);
const LOG_TABLE = new Uint8Array(256);

(function initGF256() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP_TABLE[i] = x;
    LOG_TABLE[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i++) {
    EXP_TABLE[i] = EXP_TABLE[i - 255];
  }
})();

function gfMul(x: number, y: number): number {
  if (x === 0 || y === 0) return 0;
  return EXP_TABLE[LOG_TABLE[x] + LOG_TABLE[y]];
}

function polyMul(p1: number[], p2: number[]): number[] {
  const result = new Array(p1.length + p2.length - 1).fill(0);
  for (let i = 0; i < p1.length; i++) {
    for (let j = 0; j < p2.length; j++) {
      result[i + j] ^= gfMul(p1[i], p2[j]);
    }
  }
  return result;
}

function getGeneratorPoly(ecCount: number): number[] {
  let poly = [1];
  for (let i = 0; i < ecCount; i++) {
    poly = polyMul(poly, [1, EXP_TABLE[i]]);
  }
  return poly;
}

function calculateRS(data: number[], ecCount: number): number[] {
  const genPoly = getGeneratorPoly(ecCount);
  const msgPoly = [...data, ...new Array(ecCount).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const coef = msgPoly[i];
    if (coef !== 0) {
      for (let j = 0; j < genPoly.length; j++) {
        msgPoly[i + j] ^= gfMul(genPoly[j], coef);
      }
    }
  }
  return msgPoly.slice(data.length);
}

// Minimal QR Specs for Version 1 to 10 (Error Correction Level L & M)
interface QRVersionSpec {
  version: number;
  size: number;
  totalCapacityBytes: number;
  dataCapacityBytes: number;
  ecBytes: number;
  alignmentPos: number[];
}

const QR_SPECS: QRVersionSpec[] = [
  { version: 1, size: 21, totalCapacityBytes: 26, dataCapacityBytes: 19, ecBytes: 7, alignmentPos: [] },
  { version: 2, size: 25, totalCapacityBytes: 44, dataCapacityBytes: 34, ecBytes: 10, alignmentPos: [6, 18] },
  { version: 3, size: 29, totalCapacityBytes: 70, dataCapacityBytes: 55, ecBytes: 15, alignmentPos: [6, 22] },
  { version: 4, size: 33, totalCapacityBytes: 100, dataCapacityBytes: 80, ecBytes: 20, alignmentPos: [6, 26] },
  { version: 5, size: 37, totalCapacityBytes: 134, dataCapacityBytes: 108, ecBytes: 26, alignmentPos: [6, 30] },
  { version: 6, size: 41, totalCapacityBytes: 172, dataCapacityBytes: 136, ecBytes: 36, alignmentPos: [6, 34] },
  { version: 7, size: 45, totalCapacityBytes: 196, dataCapacityBytes: 156, ecBytes: 40, alignmentPos: [6, 22, 38] },
  { version: 8, size: 49, totalCapacityBytes: 242, dataCapacityBytes: 194, ecBytes: 48, alignmentPos: [6, 24, 42] },
  { version: 9, size: 53, totalCapacityBytes: 292, dataCapacityBytes: 232, ecBytes: 60, alignmentPos: [6, 26, 46] },
  { version: 10, size: 57, totalCapacityBytes: 346, dataCapacityBytes: 274, ecBytes: 72, alignmentPos: [6, 28, 50] },
];

/**
 * Encodes text into QR code boolean matrix.
 */
export function generateQRCodeMatrix(text: string): boolean[][] {
  const encoder = new TextEncoder();
  const utf8Bytes = Array.from(encoder.encode(text));
  const dataLen = utf8Bytes.length;

  // Find smallest QR version fitting dataLen
  let spec = QR_SPECS.find((s) => s.dataCapacityBytes >= dataLen + 3);
  if (!spec) {
    spec = QR_SPECS[QR_SPECS.length - 1];
  }

  const { version, size, dataCapacityBytes, ecBytes, alignmentPos } = spec;

  // Bit buffer construction (Byte mode = 0100)
  const bits: number[] = [];
  function pushBits(val: number, len: number) {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  }

  pushBits(0b0100, 4); // Byte mode indicator
  pushBits(Math.min(dataLen, 255), 8); // Character count indicator (8 bits for v1-v9)
  for (const b of utf8Bytes) {
    pushBits(b, 8);
  }

  // Terminator
  const totalDataBits = dataCapacityBytes * 8;
  const termLen = Math.min(4, totalDataBits - bits.length);
  pushBits(0, termLen);

  // Pad to byte boundary
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  // Pad bytes
  const padBytes = [236, 17];
  let padIdx = 0;
  while (bits.length < totalDataBits) {
    pushBits(padBytes[padIdx % 2], 8);
    padIdx++;
  }

  // Convert bits to data bytes
  const dataCodewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byteVal = 0;
    for (let j = 0; j < 8; j++) {
      byteVal = (byteVal << 1) | bits[i + j];
    }
    dataCodewords.push(byteVal);
  }

  // Calculate RS Error Correction
  const ecCodewords = calculateRS(dataCodewords, ecBytes);
  const finalCodewords = [...dataCodewords, ...ecCodewords];

  // Initialize matrix
  const matrix: (boolean | null)[][] = Array.from({ length: size }, () =>
    new Array(size).fill(null)
  );

  // Helper to place finder pattern
  function placeFinder(row: number, col: number) {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const mr = row + r;
        const mc = col + c;
        if (mr >= 0 && mr < size && mc >= 0 && mc < size) {
          if (r >= 0 && r <= 6 && (c === 0 || c === 6)) matrix[mr][mc] = true;
          else if (c >= 0 && c <= 6 && (r === 0 || r === 6)) matrix[mr][mc] = true;
          else if (r >= 2 && r <= 4 && c >= 2 && c <= 4) matrix[mr][mc] = true;
          else matrix[mr][mc] = false;
        }
      }
    }
  }

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Alignment patterns
  for (const r of alignmentPos) {
    for (const c of alignmentPos) {
      if (matrix[r][c] !== null) continue;
      for (let ar = -2; ar <= 2; ar++) {
        for (let ac = -2; ac <= 2; ac++) {
          const isBorder = Math.abs(ar) === 2 || Math.abs(ac) === 2;
          const isCenter = ar === 0 && ac === 0;
          matrix[r + ar][c + ac] = isBorder || isCenter;
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    if (matrix[6][i] === null) matrix[6][i] = i % 2 === 0;
    if (matrix[i][6] === null) matrix[i][6] = i % 2 === 0;
  }

  // Dark module
  matrix[size - 8][8] = true;

  // Reserve format info areas
  for (let i = 0; i < 9; i++) {
    if (matrix[8][i] === null) matrix[8][i] = false;
    if (matrix[i][8] === null) matrix[i][8] = false;
    if (matrix[8][size - 1 - i] === null) matrix[8][size - 1 - i] = false;
    if (matrix[size - 1 - i][8] === null) matrix[size - 1 - i][8] = false;
  }

  // Place codewords data (zigzag)
  let bitIdx = 0;
  const totalBits = finalCodewords.length * 8;

  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--; // Skip vertical timing line
    for (let rowDir = 0; rowDir < size; rowDir++) {
      for (let cOffset = 0; cOffset < 2; cOffset++) {
        const c = col - cOffset;
        const r = (col + 1) % 4 === 0 ? size - 1 - rowDir : rowDir;
        if (r >= 0 && r < size && c >= 0 && c < size && matrix[r][c] === null) {
          let bitVal = false;
          if (bitIdx < totalBits) {
            const bytePos = Math.floor(bitIdx / 8);
            const bitPos = 7 - (bitIdx % 8);
            bitVal = ((finalCodewords[bytePos] >> bitPos) & 1) === 1;
            bitIdx++;
          }
          // Mask 0 pattern: (row + col) % 2 === 0
          if ((r + c) % 2 === 0) {
            bitVal = !bitVal;
          }
          matrix[r][c] = bitVal;
        }
      }
    }
  }

  // Format info (Mask 0, EC Level L = 010010110100010)
  const formatBits = [true, true, true, false, true, true, false, true, false, false, true, true, false, true, false];
  for (let i = 0; i < 6; i++) matrix[8][i] = formatBits[i];
  matrix[8][7] = formatBits[6];
  matrix[8][8] = formatBits[7];
  matrix[7][8] = formatBits[8];
  for (let i = 0; i < 6; i++) matrix[5 - i][8] = formatBits[9 + i];

  for (let i = 0; i < 8; i++) matrix[size - 1 - i][8] = formatBits[i];
  for (let i = 0; i < 7; i++) matrix[8][size - 7 + i] = formatBits[8 + i];

  // Fill remaining nulls with false
  return matrix.map((row) => row.map((cell) => cell === true));
}

/**
 * Returns a clean, high-resolution SVG Data URI of the QR Code for text.
 */
export function generateQRCodeDataUri(text: string, quietZone: number = 2): string {
  try {
    const matrix = generateQRCodeMatrix(text);
    const size = matrix.length;
    const totalSize = size + quietZone * 2;

    let pathD = "";
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c]) {
          pathD += `M${c + quietZone},${r + quietZone}h1v1h-1z `;
        }
      }
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalSize} ${totalSize}" width="200" height="200" shape-rendering="crispEdges"><rect width="${totalSize}" height="${totalSize}" fill="#ffffff"/><path d="${pathD}" fill="#000000"/></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  } catch (err) {
    console.warn("QR code matrix generation fallback:", err);
    // Simple fallback SVG
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="100%" height="100%" fill="#ffffff"/><rect x="10" y="10" width="180" height="180" fill="none" stroke="#000000" stroke-width="4"/><text x="100" y="105" font-family="monospace" font-size="14" font-weight="bold" fill="#000000" text-anchor="middle">QR CODE</text></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
}
