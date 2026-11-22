import React from "react";
import { Text, type TextProps } from "react-native";
import { colors, typography } from "./theme";

interface MoneyTextProps extends TextProps {
  tetri: number | null;
  size?: "sm" | "md" | "lg" | "xl";
  partial?: boolean;
}

/** Formats integer tetri as GEL. Money is never shown as a float — format only here. */
export function MoneyText({ tetri, size = "md", partial = false, style, ...rest }: MoneyTextProps) {
  if (tetri === null) {
    return (
      <Text
        {...rest}
        style={[{ fontSize: typography.sizes[size], color: colors.muted }, style]}
      >
        {"—"}
      </Text>
    );
  }

  const lari = Math.trunc(tetri / 100);
  const rem = Math.abs(tetri % 100);
  const formatted = `${lari}.${String(rem).padStart(2, "0")} ₾`;

  return (
    <Text
      {...rest}
      style={[
        { fontSize: typography.sizes[size], color: partial ? colors.muted : colors.text },
        style,
      ]}
    >
      {formatted}
      {partial ? " *" : ""}
    </Text>
  );
}
