/**
 * Generador minimalista de códigos QR estándar ISO/IEC 18004 (Modo Byte, Nivel de corrección L, Versiones 1–6).
 * Sin dependencias externas ni llamadas a terceros: evita bloqueos de CSP y funciona sin conexión.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly: Uint8Array = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (const byte of data) {
    const factor = byte ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let i = 0; i < ecCount; i++) {
        rem[i] ^= gfMul(gen[i + 1], factor);
      }
    }
  }
  return rem;
}

/**
 * Especificación para EC Level L, versiones 1–6 (todas usan 1 bloque RS excepto v6 con 2 bloques).
 * [version, totalCodewords, ecCodewordsPerBlock, blocks, alignmentCenters]
 */
const VERSIONS: Array<{
  version: number;
  dataCodewords: number;
  ecPerBlock: number;
  blocks: number;
  align: number[];
}> = [
  { version: 1, dataCodewords: 19, ecPerBlock: 7, blocks: 1, align: [] },
  { version: 2, dataCodewords: 34, ecPerBlock: 10, blocks: 1, align: [6, 18] },
  { version: 3, dataCodewords: 55, ecPerBlock: 15, blocks: 1, align: [6, 22] },
  { version: 4, dataCodewords: 80, ecPerBlock: 20, blocks: 1, align: [6, 26] },
  { version: 5, dataCodewords: 108, ecPerBlock: 26, blocks: 1, align: [6, 30] },
  { version: 6, dataCodewords: 136, ecPerBlock: 18, blocks: 2, align: [6, 34] },
];

function encodeByteData(bytes: Uint8Array, dataCodewords: number): Uint8Array {
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  // Modo Byte (0100) + longitud en 8 bits (versiones 1–9)
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const capacityBits = dataCodewords * 8;
  const termLen = Math.min(4, capacityBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const out = new Uint8Array(dataCodewords);
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    out[i / 8] = byte;
  }

  let padIdx = bits.length / 8;
  const padBytes = [0xec, 0x11];
  let toggle = 0;
  while (padIdx < dataCodewords) {
    out[padIdx++] = padBytes[toggle];
    toggle ^= 1;
  }
  return out;
}

/** Información de formato precalculada para EC Level L (01) + Mask 0 (000) con BCH y máscara 101010000010010. */
const FORMAT_BITS_L_MASK0 = 0x77c4;

export function buildQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const spec = VERSIONS.find((v) => v.dataCodewords >= bytes.length + 2);
  if (!spec) {
    throw new Error("El contenido excede el límite soportado para el código QR.");
  }

  const size = spec.version * 4 + 17;
  const data = encodeByteData(bytes, spec.dataCodewords);

  // Construir bloques de datos + corrección Reed-Solomon e intercalar
  const blockSize = spec.dataCodewords / spec.blocks;
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = data.slice(b * blockSize, (b + 1) * blockSize);
    dataBlocks.push(slice);
    ecBlocks.push(rsComputeEc(slice, spec.ecPerBlock));
  }

  const codewords: number[] = [];
  for (let i = 0; i < blockSize; i++) {
    for (const blk of dataBlocks) codewords.push(blk[i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const blk of ecBlocks) codewords.push(blk[i]);
  }

  const modules: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false),
  );
  const reserved: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false),
  );

  const setFunction = (r: number, c: number, dark: boolean) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    modules[r][c] = dark;
    reserved[r][c] = true;
  };

  // Patrones de búsqueda (3 esquinas) + separadores
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunction(r, c, inOuter && (onBorder || inCenter));
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Patrones de alineación
  for (const rCenter of spec.align) {
    for (const cCenter of spec.align) {
      if (reserved[rCenter][cCenter]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunction(rCenter + dr, cCenter + dc, dark);
        }
      }
    }
  }

  // Patrones de sincronización (timing)
  for (let i = 8; i < size - 8; i++) {
    if (!reserved[6][i]) setFunction(6, i, i % 2 === 0);
    if (!reserved[i][6]) setFunction(i, 6, i % 2 === 0);
  }

  // Módulo oscuro fijo
  setFunction(size - 8, 8, true);

  // Reservar áreas de información de formato
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = true;
    reserved[size - 1 - i][8] = true;
  }

  // Colocar bits de datos + EC en zigzag y aplicar máscara 0: (r + c) % 2 === 0
  let bitIndex = 0;
  const totalBits = codewords.length * 8;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let offset = 0; offset < 2; offset++) {
        const c = right - offset;
        if (reserved[r][c]) continue;
        let bit = false;
        if (bitIndex < totalBits) {
          const cw = codewords[bitIndex >>> 3];
          bit = ((cw >>> (7 - (bitIndex & 7))) & 1) === 1;
          bitIndex++;
        }
        const masked = (r + c) % 2 === 0 ? !bit : bit;
        modules[r][c] = masked;
      }
    }
    upward = !upward;
  }

  // Escribir bits de formato (EC L + Mask 0)
  for (let i = 0; i <= 5; i++) {
    const bit = ((FORMAT_BITS_L_MASK0 >>> i) & 1) === 1;
    modules[8][i] = bit;
    modules[size - 1 - i][8] = bit;
  }
  modules[8][7] = ((FORMAT_BITS_L_MASK0 >>> 6) & 1) === 1;
  modules[size - 7][8] = ((FORMAT_BITS_L_MASK0 >>> 6) & 1) === 1;
  modules[8][8] = ((FORMAT_BITS_L_MASK0 >>> 7) & 1) === 1;
  modules[8][size - 8] = ((FORMAT_BITS_L_MASK0 >>> 7) & 1) === 1;
  modules[7][8] = ((FORMAT_BITS_L_MASK0 >>> 8) & 1) === 1;
  modules[8][size - 7] = ((FORMAT_BITS_L_MASK0 >>> 8) & 1) === 1;
  for (let i = 9; i < 15; i++) {
    const bit = ((FORMAT_BITS_L_MASK0 >>> i) & 1) === 1;
    modules[14 - i][8] = bit;
    modules[8][size - 15 + i] = bit;
  }

  return modules;
}
