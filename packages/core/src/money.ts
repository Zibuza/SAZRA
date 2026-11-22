export type Tetri = number;

export function assertTetri(n: number): Tetri {
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new RangeError(`assertTetri: expected non-negative safe integer, got ${n}`);
  }
  return n;
}

export function parseGelInput(input: string): Tetri {
  if (input === "" || !/^\d+(\.\d{1,2})?$/.test(input)) {
    throw new Error(`parseGelInput: invalid input "${input}"`);
  }
  const parts = input.split(".");
  const whole = parseInt(parts[0]!, 10) * 100;
  const frac = parts[1] !== undefined
    ? parseInt(parts[1].padEnd(2, "0"), 10)
    : 0;
  return assertTetri(whole + frac);
}

/** Reverse of parseGelInput: produces "240.00" style string with no currency symbol. */
export function formatPlain(tetri: Tetri): string {
  const whole = Math.floor(tetri / 100);
  const frac = tetri % 100;
  return `${whole}.${String(frac).padStart(2, "0")}`;
}

export function formatGel(tetri: Tetri, locale: "ka" | "en"): string {
  const whole = Math.floor(tetri / 100);
  const frac = tetri % 100;
  const fracStr = String(frac).padStart(2, "0");

  if (locale === "ka") {
    // thousands separator: regular space, decimal separator: comma
    const wholeFormatted = formatThousands(whole, " ");
    return `${wholeFormatted},${fracStr} ₾`;
  } else {
    // thousands separator: comma, decimal separator: dot, symbol prefix
    const wholeFormatted = formatThousands(whole, ",");
    return `₾${wholeFormatted}.${fracStr}`;
  }
}

function formatThousands(n: number, sep: string): string {
  const s = String(n);
  let result = "";
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) result += sep;
    result += s[i];
  }
  return result;
}

export function add(a: Tetri, b: Tetri): Tetri {
  return a + b;
}

export function multiply(tetri: Tetri, factor: number): Tetri {
  if (!Number.isInteger(factor) || factor < 0) {
    throw new RangeError(`multiply: factor must be a non-negative integer, got ${factor}`);
  }
  return tetri * factor;
}

export function sum(values: Tetri[]): Tetri {
  return values.reduce((acc, v) => acc + v, 0);
}
