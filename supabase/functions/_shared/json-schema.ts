// Minimal zod → JSON Schema for tool input_schema, covering only the zod types our schemas use.
// Emits what strict tool use accepts: types, enum, const, anyOf, required, additionalProperties: false.
// Numeric and length limits are left out (strict mode rejects them); zod still checks them on parse.
import { z } from "zod";

export type JsonSchema = Record<string, unknown>;

function isOptional(s: z.ZodTypeAny): boolean {
  return s instanceof z.ZodOptional || s instanceof z.ZodDefault;
}

export function toJsonSchema(s: z.ZodTypeAny): JsonSchema {
  if (s instanceof z.ZodObject) {
    const shape = s.shape as Record<string, z.ZodTypeAny>;
    const properties: Record<string, JsonSchema> = {};
    const required: string[] = [];
    for (const [key, value] of Object.entries(shape)) {
      properties[key] = toJsonSchema(value);
      if (!isOptional(value)) required.push(key);
    }
    return { type: "object", properties, required, additionalProperties: false };
  }
  if (s instanceof z.ZodString) return { type: "string" };
  if (s instanceof z.ZodNumber) return { type: s.isInt ? "integer" : "number" };
  if (s instanceof z.ZodBoolean) return { type: "boolean" };
  if (s instanceof z.ZodLiteral) {
    const value: unknown = s.value;
    return { type: typeof value, const: value };
  }
  if (s instanceof z.ZodEnum) return { type: "string", enum: [...(s.options as string[])] };
  if (s instanceof z.ZodArray) return { type: "array", items: toJsonSchema(s.element) };
  if (s instanceof z.ZodNullable) return { anyOf: [toJsonSchema(s.unwrap()), { type: "null" }] };
  if (s instanceof z.ZodOptional) return toJsonSchema(s.unwrap());
  if (s instanceof z.ZodDefault) return toJsonSchema(s.removeDefault());
  if (s instanceof z.ZodEffects) return toJsonSchema(s.innerType());
  throw new Error(`toJsonSchema: unsupported zod type ${s.constructor.name}`);
}
