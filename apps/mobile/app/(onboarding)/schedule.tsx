import React from "react";
import { StyleSheet, Text, View, Pressable, Switch } from "react-native";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Screen, Button } from "../../src/ui";
import { colors, spacing, typography, radius, shadow, minTouchTarget } from "../../src/ui/theme";
import { useOnboardingStore } from "../../src/store";

const DAY_INDICES = [0, 1, 2, 3, 4, 5, 6];

function DayRow({
  label,
  selected,
  onToggle,
  t,
}: {
  label: string;
  selected: number[];
  onToggle: (day: number) => void;
  t: (key: string) => string;
}) {
  return (
    <View style={rowStyles.container}>
      <Text style={rowStyles.label}>{label}</Text>
      <View style={rowStyles.days}>
        {DAY_INDICES.map((d) => {
          const active = selected.includes(d);
          return (
            <Pressable
              key={d}
              style={[rowStyles.circle, active && rowStyles.circleActive]}
              onPress={() => onToggle(d)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: active }}
              accessibilityLabel={t(`onboarding.day_${d}`)}
            >
              <Text style={[rowStyles.dayText, active && rowStyles.dayTextActive]}>
                {t(`onboarding.day_${d}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const rowStyles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  label: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.muted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  days: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  circle: {
    flex: 1,
    height: minTouchTarget,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  circleActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  dayText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.muted,
  },
  dayTextActive: {
    color: colors.surface,
  },
});

/** Longest stretch (in days) with no cooking, around the weekly cycle. 0 when every day is a cooking day. */
function longestCookingGap(cookingDays: number[]): number {
  if (cookingDays.length === 0 || cookingDays.length === 7) return cookingDays.length === 7 ? 1 : 0;
  const sorted = [...cookingDays].sort((a, b) => a - b);
  let max = sorted[0]! + 7 - sorted[sorted.length - 1]!; // wrap from last cooking day to the first next week
  for (let i = 1; i < sorted.length; i++) max = Math.max(max, sorted[i]! - sorted[i - 1]!);
  return max;
}

export default function ScheduleScreen() {
  const { t } = useTranslation();
  const { draft, setField } = useOnboardingStore();
  const longGap = longestCookingGap(draft.cookingDays) >= 4;

  function toggleDay(field: "eatingDays" | "cookingDays", day: number) {
    const current = draft[field];
    if (current.includes(day)) {
      setField(field, current.filter((d) => d !== day));
    } else {
      setField(field, [...current, day]);
    }
  }

  const canContinue = draft.eatingDays.length > 0;

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.step}>6 / 12</Text>
        <Text style={styles.title}>{t("onboarding.schedule_title")}</Text>
      </View>

      <View style={styles.section}>
        <DayRow
          label={t("onboarding.eating_days")}
          selected={draft.eatingDays}
          onToggle={(d) => toggleDay("eatingDays", d)}
          t={t}
        />
      </View>

      <View style={styles.section}>
        <DayRow
          label={t("onboarding.cooking_days")}
          selected={draft.cookingDays}
          onToggle={(d) => toggleDay("cookingDays", d)}
          t={t}
        />
        {longGap && <Text style={styles.hint}>{`💡 ${t("onboarding.long_gap_hint")}`}</Text>}
      </View>

      <View style={styles.toggleRow}>
        <Text style={styles.toggleTitle}>{t("onboarding.leftovers")}</Text>
        <Switch
          value={draft.leftovers}
          onValueChange={(v) => setField("leftovers", v)}
          trackColor={{ false: colors.border, true: colors.accent }}
          thumbColor={colors.surface}
          accessibilityLabel={t("onboarding.leftovers")}
        />
      </View>

      <View style={styles.spacer} />

      <Button
        label={t("onboarding.finish")}
        fullWidth
        disabled={!canContinue}
        onPress={() => router.push("/(onboarding)/kitchen")}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  step: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
    fontWeight: typography.weights.medium,
  },
  title: {
    fontSize: typography.sizes.xxl,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  section: {
    paddingBottom: spacing.xxl,
  },
  hint: {
    marginTop: spacing.sm,
    fontSize: typography.sizes.sm,
    color: colors.muted,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  toggleTitle: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.medium,
    color: colors.text,
  },
  spacer: {
    flex: 1,
  },
});
