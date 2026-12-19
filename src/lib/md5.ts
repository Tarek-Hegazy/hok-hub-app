// src/lib/md5.ts
//
// md5 مكتوب هنا بنفسه بدل أي مكتبة: محتاجينه لبصمة الخطأ (fingerprint) بس،
// والتطبيق بيتبني على ويب وموبايل، فمفيش دالة md5 جاهزة في الاتنين. النسخة دي
// بتشتغل على UTF-8 صح (النصوص العربية بتتحوّل لبايتات قبل الحساب).

const SHIFTS = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14,
  20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6,
  10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const K = Array.from(
  { length: 64 },
  (_, index) => Math.floor(Math.abs(Math.sin(index + 1)) * 4294967296) | 0,
);

function utf8Bytes(input: string): number[] {
  const bytes: number[] = [];
  for (const char of input) {
    const code = char.codePointAt(0) as number;
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return bytes;
}

function rotateLeft(value: number, bits: number): number {
  return (value << bits) | (value >>> (32 - bits)) | 0;
}

function wordToHex(word: number): string {
  let out = "";
  for (let index = 0; index < 4; index += 1) {
    out += ((word >>> (index * 8)) & 0xff).toString(16).padStart(2, "0");
  }
  return out;
}

export function md5(input: string): string {
  const bytes = utf8Bytes(input);
  const bitLength = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  bytes.push(
    bitLength & 0xff,
    (bitLength >>> 8) & 0xff,
    (bitLength >>> 16) & 0xff,
    (bitLength >>> 24) & 0xff,
    0,
    0,
    0,
    0,
  );

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  for (let offset = 0; offset < bytes.length; offset += 64) {
    const chunk = new Array<number>(16).fill(0);
    for (let index = 0; index < 16; index += 1) {
      const base = offset + index * 4;
      chunk[index] =
        bytes[base] | (bytes[base + 1] << 8) | (bytes[base + 2] << 16) | (bytes[base + 3] << 24);
    }

    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;

    for (let index = 0; index < 64; index += 1) {
      let mixed: number;
      let position: number;
      if (index < 16) {
        mixed = (b & c) | (~b & d);
        position = index;
      } else if (index < 32) {
        mixed = (d & b) | (~d & c);
        position = (5 * index + 1) % 16;
      } else if (index < 48) {
        mixed = b ^ c ^ d;
        position = (3 * index + 5) % 16;
      } else {
        mixed = c ^ (b | ~d);
        position = (7 * index) % 16;
      }
      const previousD = d;
      d = c;
      c = b;
      const sum = (a + mixed + K[index] + chunk[position]) | 0;
      b = (b + rotateLeft(sum, SHIFTS[index])) | 0;
      a = previousD;
    }

    a0 = (a0 + a) | 0;
    b0 = (b0 + b) | 0;
    c0 = (c0 + c) | 0;
    d0 = (d0 + d) | 0;
  }

  return [a0, b0, c0, d0].map(wordToHex).join("");
}
