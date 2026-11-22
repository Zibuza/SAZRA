export const INVALID_UNIT_CONVERSION = "INVALID_UNIT_CONVERSION";

export type MassUnit = "g" | "kg";
export type VolumeUnit = "ml" | "L";
export type CountUnit = "pcs";
export type Unit = MassUnit | VolumeUnit | CountUnit;

export interface ConversionFactor {
  /** grams per millilitre for a specific ingredient (e.g. milk ≈ 1.03 g/ml → mlPerG = 1/1.03) */
  mlPerG?: number;
}

/** Convert a quantity from one unit to another.
 *  Mass units normalize to g, volume units to ml.
 *  Cross-domain (ml<->g) requires a ConversionFactor.
 *  Throws INVALID_UNIT_CONVERSION when the conversion is impossible. */
export function convert(
  value: number,
  from: Unit,
  to: Unit,
  factor?: ConversionFactor
): number {
  // Normalize to base unit first
  const baseValue = toBase(value, from);
  const baseFrom = baseUnit(from);
  const baseTo = baseUnit(to);

  if (baseFrom === baseTo) {
    return baseValue / baseScale(to);
  }

  // Cross-domain: ml <-> g only
  if (baseFrom === "ml" && baseTo === "g") {
    if (!factor?.mlPerG) {
      throw new Error(INVALID_UNIT_CONVERSION);
    }
    // mlPerG = ml per gram, so g = ml / mlPerG
    return (baseValue / factor.mlPerG) / baseScale(to);
  }

  if (baseFrom === "g" && baseTo === "ml") {
    if (!factor?.mlPerG) {
      throw new Error(INVALID_UNIT_CONVERSION);
    }
    // ml = g * mlPerG
    return (baseValue * factor.mlPerG) / baseScale(to);
  }

  throw new Error(INVALID_UNIT_CONVERSION);
}

function toBase(value: number, unit: Unit): number {
  switch (unit) {
    case "g": return value;
    case "kg": return value * 1000;
    case "ml": return value;
    case "L": return value * 1000;
    case "pcs": return value;
  }
}

function baseUnit(unit: Unit): "g" | "ml" | "pcs" {
  switch (unit) {
    case "g": case "kg": return "g";
    case "ml": case "L": return "ml";
    case "pcs": return "pcs";
  }
}

function baseScale(unit: Unit): number {
  switch (unit) {
    case "kg": return 1000;
    case "L": return 1000;
    default: return 1;
  }
}
