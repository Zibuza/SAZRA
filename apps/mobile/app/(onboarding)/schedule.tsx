import React from "react";
import { StyleSheet, Text, View, Pressable, Switch } from "react-native";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { router } from "expo-router";
import { validateSchedule, type ScheduleValidation } from "@sazra/core";
import { Screen, Button, ProgressDots } from "../../src/ui";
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

function formatDayRange(days: number[], t: TFunction): string {
  if (days.length === 0) return "";
  const sorted = [...days].sort((a, b) => a - b);
  const isContiguous = sorted.every((d, i) => i === 0 || d === sorted[i - 1]! + 1);
  if (isContiguous && sorted.length > 1) {
    return `${t(`onboarding.day_long_${sorted[0]}`)}-${t(`onboarding.day_long_${sorted[sorted.length - 1]}`)}`;
  }
  return sorted.map((d) => t(`onboarding.day_long_${d}`)).join(", ");
}

function validationMessage(
  v: ScheduleValidation,
  t: TFunction,
): { kind: "error" | "warning"; text: string } | null {
  if (!v.ok && v.error) {
    switch (v.error.code) {
      case "NO_EATING":
        return { kind: "error", text: t("onboarding.err_no_eating") };
      case "NO_COOKING":
        return { kind: "error", text: t("onboarding.err_no_cooking") };
      case "LEFTOVERS_OFF_MISMATCH":
        return { kind: "error", text: t("onboarding.err_leftovers_off_mismatch") };
      case "EATING_BEFORE_FIRST_COOK":
        return {
          kind: "error",
          text: t("onboarding.err_eating_before_first_cook", {
            range: formatDayRange(v.error.uncoveredDays, t),
            firstCook: t(`onboarding.day_long_${v.error.firstCookingDay}`),
          }),
        };
    }
  }
  if (v.warning?.code === "LONG_GAP") {
    return { kind: "warning", text: t("onboarding.long_gap_hint") };
  }
  return null;
}

export default function ScheduleScreen() {
  const { t } = useTranslation();
  const { draft, setField } = useOnboardingStore();

  const validation = validateSchedule({
    eatingDays: draft.eatingDays,
    cookingDays: draft.cookingDays,
    leftovers: draft.leftovers,
  });
  const message = validationMessage(validation, t);

  function toggleDay(field: "eatingDays" | "cookingDays", day: number) {
    const current = draft[field];
    if (current.includes(day)) {
      setField(field, current.filter((d) => d !== day));
    } else {
      setField(field, [...current, day]);
    }
  }

  return (
    <Screen>
      <View style={styles.header}>
        <ProgressDots total={11} current={4} />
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

      {message && (
        <Text
          style={[
            styles.message,
            message.kind === "error" ? styles.messageError : styles.messageWarning,
          ]}
          accessibilityRole={message.kind === "error" ? "alert" : "text"}
        >
          {message.kind === "error" ? `⛔ ${message.text}` : `💡 ${message.text}`}
        </Text>
      )}

      <View style={styles.spacer} />

      <Button
        label={t("onboarding.finish")}
        fullWidth
        disabled={!validation.ok}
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
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  toggleTitle: {
    flex: 1,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.text,
    marginRight: spacing.sm,
  },
  message: {
    marginTop: spacing.md,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    lineHeight: 20,
  },
  messageError: {
    color: colors.error,
  },
  messageWarning: {
    color: colors.quick,
  },
  spacer: {
    flex: 1,
  },
});
