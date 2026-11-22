import React, { useState } from "react";
import { StyleSheet, Text, View, TextInput, FlatList, Pressable } from "react-native";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Screen, Button, ProgressDots } from "../../src/ui";
import { colors, spacing, typography, radius, shadow, minTouchTarget } from "../../src/ui/theme";
import { useOnboardingStore } from "../../src/store";
import { searchIngredients } from "@sazra/core";
import { INGREDIENT_ALIASES, INGREDIENT_DISPLAY } from "../../src/data/ingredients";
import type { OnboardingDraft } from "../../src/store";

type DislikeLevel = "never" | "avoid";

export default function DislikesScreen() {
  const { t } = useTranslation();
  const { draft, setField } = useOnboardingStore();
  const [query, setQuery] = useState("");

  const results =
    query.trim().length > 0
      ? searchIngredients(query, INGREDIENT_ALIASES).slice(0, 10)
      : [];

  function add(ingredientId: string) {
    if (draft.dislikes.some((d) => d.ingredientId === ingredientId)) return;
    setField("dislikes", [...draft.dislikes, { ingredientId, level: "avoid" }]);
    setQuery("");
  }

  function remove(ingredientId: string) {
    setField(
      "dislikes",
      draft.dislikes.filter((d) => d.ingredientId !== ingredientId)
    );
  }

  function toggleLevel(ingredientId: string) {
    setField(
      "dislikes",
      draft.dislikes.map((d) =>
        d.ingredientId === ingredientId
          ? { ...d, level: d.level === "never" ? "avoid" : "never" as DislikeLevel }
          : d
      )
    );
  }

  function displayName(id: string): string {
    const info = INGREDIENT_DISPLAY[id];
    if (!info) return id;
    return t("common.language" as never) === "ka" ? info.name_ka : info.name_en;
  }

  return (
    <Screen>
      <View style={styles.header}>
        <ProgressDots total={11} current={8} />
        <Text style={styles.title}>{t("onboarding.dislikes_title")}</Text>
        <Text style={styles.subtitle}>{t("onboarding.dislikes_subtitle")}</Text>
      </View>

      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder={t("onboarding.dislikes_search")}
          placeholderTextColor={colors.muted}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          accessibilityLabel={t("onboarding.dislikes_search")}
        />
      </View>

      {results.length > 0 && (
        <View style={styles.resultList}>
          {results.map((id) => {
            const name = displayName(id);
            const alreadyAdded = draft.dislikes.some((d) => d.ingredientId === id);
            return (
              <Pressable
                key={id}
                style={styles.resultRow}
                onPress={() => add(id)}
                disabled={alreadyAdded}
                accessibilityLabel={name}
              >
                <Text style={[styles.resultText, alreadyAdded && styles.resultTextDim]}>
                  {name}
                </Text>
                {alreadyAdded && <Text style={styles.addedBadge}>✓</Text>}
              </Pressable>
            );
          })}
        </View>
      )}

      {query.trim().length > 1 && results.length === 0 && (
        <Text style={styles.noResults}>{t("onboarding.dislikes_no_results")}</Text>
      )}

      {draft.dislikes.length > 0 && (
        <View style={styles.selected}>
          {draft.dislikes.map(({ ingredientId, level }) => {
            const name = displayName(ingredientId);
            return (
              <View key={ingredientId} style={styles.chip}>
                <Text style={styles.chipName}>{name}</Text>
                <Pressable
                  style={[styles.levelBtn, level === "never" && styles.levelBtnActive]}
                  onPress={() => toggleLevel(ingredientId)}
                  accessibilityLabel={t("onboarding.dislike_never")}
                >
                  <Text
                    style={[styles.levelBtnText, level === "never" && styles.levelBtnTextActive]}
                  >
                    {t("onboarding.dislike_never")}
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.levelBtn, level === "avoid" && styles.levelBtnActive]}
                  onPress={() => toggleLevel(ingredientId)}
                  accessibilityLabel={t("onboarding.dislike_avoid")}
                >
                  <Text
                    style={[styles.levelBtnText, level === "avoid" && styles.levelBtnTextActive]}
                  >
                    {t("onboarding.dislike_avoid")}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => remove(ingredientId)}
                  style={styles.removeBtn}
                  accessibilityLabel="Remove"
                >
                  <Text style={styles.removeBtnText}>×</Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      )}

      <View style={styles.spacer} />

      <Button
        label={t("common.continue")}
        fullWidth
        onPress={() => router.push("/(onboarding)/budget")}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingBottom: spacing.xl, gap: spacing.sm },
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
  subtitle: { fontSize: typography.sizes.md, color: colors.muted },
  searchRow: { paddingBottom: spacing.sm },
  searchInput: {
    minHeight: minTouchTarget,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    fontSize: typography.sizes.md,
    color: colors.text,
    ...shadow.card,
  },
  resultList: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.md,
    overflow: "hidden",
  },
  resultRow: {
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  resultText: { fontSize: typography.sizes.md, color: colors.text },
  resultTextDim: { color: colors.muted },
  addedBadge: { color: colors.accent, fontWeight: typography.weights.bold },
  noResults: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
    textAlign: "center",
    paddingVertical: spacing.md,
  },
  selected: { gap: spacing.sm, paddingBottom: spacing.lg },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    flexWrap: "wrap",
    ...shadow.card,
  },
  chipName: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.text,
    marginRight: spacing.xs,
  },
  levelBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  levelBtnActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  levelBtnText: { fontSize: typography.sizes.xs, color: colors.muted },
  levelBtnTextActive: { color: colors.surface },
  removeBtn: { paddingHorizontal: spacing.xs, paddingVertical: 2 },
  removeBtnText: { fontSize: typography.sizes.lg, color: colors.muted },
  spacer: { flex: 1 },
});
