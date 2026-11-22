import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View, ActivityIndicator, Pressable } from "react-native";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Screen } from "../../src/ui";
import { colors, spacing, typography, radius } from "../../src/ui/theme";
import { useOnboardingStore, usePlanStore } from "../../src/store";
import type { PlanRevision, SerializedCookSlot, SerializedMeal } from "../../src/store";
import { buildPlanRequest } from "@sazra/core";
import type { PlanRequest } from "@sazra/core";
import { loadLocalCatalog } from "../../src/data/catalog";
import { evaluateRecipe } from "../../../../packages/core/src/suitability/evaluate";
import type { Household, Diet } from "../../../../packages/core/src/suitability/evaluate";
import { generatePlans } from "../../../../packages/core/src/planner/search";
import type { GeneratePlansResult, UncoveredDay } from "../../../../packages/core/src/planner/search";
import type { MealType } from "../../../../packages/core/src/planner/slots";
import { weekdayIndex } from "../../src/features/plan/MealBadge";
import { nextMondayIso, weekDatesFromIndices, weekdayOf } from "../../../../packages/core/src/planner/week-dates";

type Stage = "filter" | "portions" | "basket" | "prices" | "saved";
type StageStatus = "pending" | "active" | "done" | "error";
const STAGES: Stage[] = ["filter", "portions", "basket", "prices", "saved"];

function tick(): Promise<void> {
  return new Promise((r) => setTimeout(r, 80));
}

/** Day-chip indices (0=Mon..6=Sun) to dates of next week; timezone-safe (see core week-dates). */
function weekDates(eatingDays: number[]): string[] {
  return weekDatesFromIndices(nextMondayIso(new Date()), eatingDays);
}

/** Dev-only trace: stored indices -> dates -> weekday names, then the spans the engine built. */
function traceSchedule(label: string, indices: number[], dates: string[]): void {
  if (!__DEV__) return;
  const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  console.log(`[schedule] ${label} indices=${JSON.stringify(indices)} ->`, dates.map((d) => `${d} ${names[weekdayOf(d)]}`).join(", "));
}

const DIET_MAP: Record<string, Diet> = {
  vegetarian: "vegetarian", vegan: "vegan", none: "none",
};

function buildHousehold(req: PlanRequest): Household {
  const equipment = (Object.entries(req.kitchen) as [string, boolean][])
    .filter(([, v]) => v).map(([k]) => k);
  const diet: Diet = req.diets.reduce<Diet>((d, s) => DIET_MAP[s] ?? d, "none");
  const servings = req.adults + req.children * 0.6;
  return {
    allergens: req.allergies,
    excludedIngredientIds: req.dislikes.filter((d) => d.level === "never").map((d) => d.ingredientId),
    diet,
    servings,
    equipment,
    cuisinePreferences: req.cuisinePreferences,
    softDislikeIngredientIds: req.dislikes.filter((d) => d.level === "avoid").map((d) => d.ingredientId),
    strictAllergen: req.allergyStrictMode,
  };
}

function initStatuses(): Record<Stage, StageStatus> {
  return Object.fromEntries(STAGES.map((s) => [s, "pending"])) as Record<Stage, StageStatus>;
}

export default function GenerateScreen() {
  const { t } = useTranslation();
  const draft = useOnboardingStore((s) => s.draft);
  const { savePlan } = usePlanStore();
  const [statuses, setStatuses] = useState<Record<Stage, StageStatus>>(initStatuses);
  const [detail, setDetail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [uncovered, setUncovered] = useState<UncoveredDay[] | null>(null);
  const cancelled = useRef(false);
  const started = useRef(false);
  const acknowledged = useRef(false);
  const pending = useRef<{ genResult: GeneratePlansResult; request: PlanRequest } | null>(null);

  const setStage = (stage: Stage, status: StageStatus) =>
    setStatuses((prev) => ({ ...prev, [stage]: status }));

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    runGeneration();
  }, []);

  async function runGeneration() {
    try {
      const result = buildPlanRequest(draft);
      if (!result.ok) { setError("VALIDATION_FAILED"); return; }
      const request = result.request;
      savePlan(request);

      setStage("filter", "active");
      await tick();
      if (cancelled.current) return;
      const catalog = loadLocalCatalog(request.branchId);
      const household = buildHousehold(request);
      let eligible = 0;
      for (const recipe of catalog.recipes) {
        const sr = evaluateRecipe(recipe, household, "any", catalog.context, { confirmedIngredientIds: [] }, {});
        if (sr.eligible) eligible++;
      }
      setDetail(t("generate.filter_detail", { eligible, total: catalog.recipes.length }));
      setStage("filter", "done");

      await tick();
      if (cancelled.current) return;
      setStage("portions", "active");
      await tick();
      const dates = weekDates(request.eatingDays);
      const cookingDates = request.cookingDays.length > 0 ? weekDates(request.cookingDays) : undefined;
      traceSchedule("eating", request.eatingDays, dates);
      traceSchedule("cooking", request.cookingDays, cookingDates ?? []);
      const contingency = Math.round(request.budgetTetri * request.contingencyPercent / 100);
      const genResult = generatePlans({
        dates, mealTypes: request.mealTypes as MealType[],
        household: { ...household, adults: request.adults, children: request.children, hasFridge: request.kitchen.fridge },
        recipes: catalog.recipes, context: catalog.context,
        pantryBatches: [], catalog: catalog.catalog,
        branchId: request.branchId, now: new Date(),
        budgetTetri: request.budgetTetri, contingencyTetri: contingency,
        // no cooking days picked = cook on every eating day
        cookingDates,
        leftovers: request.leftovers,
        // the time limit is per cooking day (S6.6), not a per-recipe filter
        maxCookMinutesPerDay: request.maxCookingMinutes ?? undefined,
      });
      if (genResult.plans.length === 0) {
        setStage("portions", "error");
        setError(genResult.warnings.join(", ") || "NO_PLANS");
        return;
      }
      setStage("portions", "done");
      if (__DEV__) {
        for (const sp of genResult.plans[0]!.spans) console.log(`[schedule] span cook=${sp.cookDate} feeds=${sp.dates.join(",")}`);
        console.log("[schedule] uncovered", genResult.uncoveredDays.map((u) => `${u.date} gap=${u.gap}`).join(", ") || "none");
      }

      // Some eating days fall outside fridge reach of the cooking days: warn before showing a partial plan.
      if (genResult.uncoveredDays.length > 0 && !acknowledged.current) {
        pending.current = { genResult, request };
        setUncovered(genResult.uncoveredDays);
        return;
      }
      await finishGeneration(genResult, request);
    } catch (e) {
      setError(e instanceof Error ? e.message : "UNKNOWN_ERROR");
    }
  }

  async function finishGeneration(genResult: GeneratePlansResult, request: PlanRequest) {
    try {
      setStage("basket", "active");
      await tick();
      if (cancelled.current) return;
      const plan = genResult.plans[0]!;
      setDetail(t("generate.basket_detail", { priced: plan.basket.coverage.pricedLines, required: plan.basket.coverage.requiredLines }));
      setStage("basket", "done");

      await tick();
      if (cancelled.current) return;
      setStage("prices", "active");
      await tick();
      setStage("prices", "done");

      await tick();
      if (cancelled.current) return;
      setStage("saved", "active");
      const now = Date.now();
      const createdAt = new Date().toISOString();
      const allRevisions: PlanRevision[] = genResult.plans.map((p, i) => {
        const slots: SerializedCookSlot[] = p.cookSlots.map((cs) => ({
          id: cs.id, date: cs.date, mealType: cs.mealType, recipeId: cs.recipe.id,
          recipeTitle_ka: cs.recipe.title_ka, recipeTitle_en: cs.recipe.title_en, servings: cs.servings,
          feeds: cs.feeds, type: cs.type,
          eatenAs: [...new Set(p.meals.filter((m) => m.cookSlotId === cs.id).map((m) => m.mealType))],
        }));
        const titles = new Map(p.cookSlots.map((cs) => [cs.recipe.id, cs.recipe]));
        const meals: SerializedMeal[] = p.meals.map((m) => ({
          date: m.date, mealType: m.mealType, recipeId: m.recipeId,
          recipeTitle_ka: titles.get(m.recipeId)?.title_ka ?? m.recipeId,
          recipeTitle_en: titles.get(m.recipeId)?.title_en ?? m.recipeId,
          type: m.type, cookDate: m.cookDate, cookSlotId: m.cookSlotId, scaledServings: m.scaledServings,
        }));
        const basketDemands = p.demands
          .filter((d) => d.qty > 0)
          .map((d) => ({ ingredientId: d.ingredientId, neededBaseUnits: d.qty, required: true as const }));
        return {
          id: `rev_${now}_${i}`, createdAt, request,
          profile: p.profile, cookSlots: slots, meals,
          days: p.days.map((d) => ({ ...d, slotStatus: d.slotStatus.map((x) => ({ ...x })) })), summary: { ...p.summary },
          uncoveredDays: genResult.uncoveredDays.map((u) => ({ ...u })),
          basket: JSON.parse(JSON.stringify(p.basket)),
          budget: JSON.parse(JSON.stringify(p.budget)),
          warnings: [...p.warnings, ...genResult.warnings],
          basketDemands,
        };
      });
      usePlanStore.getState().saveAlternatives(allRevisions);
      setStage("saved", "done");
      await tick();
      router.replace("/(tabs)/week");
    } catch (e) {
      setError(e instanceof Error ? e.message : "UNKNOWN_ERROR");
    }
  }

  function continueAnyway() {
    const p = pending.current;
    if (!p) return;
    acknowledged.current = true;
    setUncovered(null);
    finishGeneration(p.genResult, p.request);
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>{t("generate.title")}</Text>
        <Text style={styles.subtitle}>{t("generate.subtitle")}</Text>
      </View>
      <View style={styles.stages}>
        {STAGES.map((s) => (
          <StageRow key={s} label={t(`generate.stage_${s}`)} status={statuses[s]} />
        ))}
      </View>
      {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      {uncovered && !error ? (
        <View style={styles.warnBox}>
          <Text style={styles.warnText}>
            {t("generate.uncovered_warning", { days: uncoveredDayNames(uncovered, t) })}
          </Text>
          <View style={styles.warnActions}>
            <Pressable style={styles.warnPrimary} onPress={() => router.replace("/(onboarding)/schedule")}>
              <Text style={styles.warnPrimaryText}>{t("generate.change_schedule")}</Text>
            </Pressable>
            <Pressable style={styles.warnSecondary} onPress={continueAnyway}>
              <Text style={styles.warnSecondaryText}>{t("generate.continue_anyway")}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.retryBtn} onPress={() => { setError(null); setStatuses(initStatuses()); setDetail(""); started.current = false; cancelled.current = false; runGeneration(); }}>
            <Text style={styles.retryText}>{t("common.retry")}</Text>
          </Pressable>
        </View>
      ) : null}
      <View style={styles.spacer} />
      {!error && !uncovered && <Pressable style={styles.cancelBtn} onPress={() => { cancelled.current = true; router.back(); }}>
        <Text style={styles.cancelText}>{t("common.cancel")}</Text>
      </Pressable>}
    </Screen>
  );
}

/** Comma-joined weekday names of the uncovered dates, in the current locale. */
function uncoveredDayNames(uncovered: UncoveredDay[], t: ReturnType<typeof useTranslation>["t"]): string {
  const names = t("week.day_names", { returnObjects: true }) as string[];
  return uncovered.map((u) => names[weekdayIndex(u.date)] ?? u.date).join(", ");
}

function StageRow({ label, status }: { label: string; status: StageStatus }) {
  return (
    <View style={stageStyles.row}>
      <View style={stageStyles.icon}>
        {status === "pending" && <View style={stageStyles.dot} />}
        {status === "active" && <ActivityIndicator size="small" color={colors.accent} />}
        {status === "done" && <Text style={stageStyles.check}>✓</Text>}
        {status === "error" && <Text style={stageStyles.cross}>✗</Text>}
      </View>
      <Text style={[stageStyles.label, status === "done" && stageStyles.labelDone, status === "active" && stageStyles.labelActive]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingBottom: spacing.xxl, gap: spacing.sm },
  title: { fontSize: typography.sizes.xxl, fontWeight: typography.weights.bold, color: colors.text },
  subtitle: { fontSize: typography.sizes.md, color: colors.muted },
  stages: { gap: spacing.lg, paddingVertical: spacing.lg },
  detail: { fontSize: typography.sizes.sm, color: colors.muted, paddingTop: spacing.sm },
  warnBox: { backgroundColor: "#FEF3C7", borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md, borderWidth: 1, borderColor: colors.warn },
  warnText: { fontSize: typography.sizes.sm, color: "#92400E", lineHeight: 20 },
  warnActions: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
  warnPrimary: { paddingVertical: spacing.sm, paddingHorizontal: spacing.lg, backgroundColor: colors.accent, borderRadius: radius.lg, minHeight: 40, justifyContent: "center" },
  warnPrimaryText: { color: colors.surface, fontWeight: typography.weights.semibold, fontSize: typography.sizes.sm },
  warnSecondary: { paddingVertical: spacing.sm, paddingHorizontal: spacing.lg, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border, minHeight: 40, justifyContent: "center" },
  warnSecondaryText: { color: colors.text, fontWeight: typography.weights.medium, fontSize: typography.sizes.sm },
  errorBox: { backgroundColor: "#FEE2E2", borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm, borderWidth: 1, borderColor: colors.error },
  errorText: { fontSize: typography.sizes.sm, color: colors.error },
  retryBtn: { alignSelf: "flex-start", paddingVertical: spacing.sm, paddingHorizontal: spacing.lg, backgroundColor: colors.accent, borderRadius: radius.lg, minHeight: 40, justifyContent: "center" },
  retryText: { color: colors.surface, fontWeight: typography.weights.semibold, fontSize: typography.sizes.sm },
  spacer: { flex: 1 },
  cancelBtn: { alignSelf: "center", paddingVertical: spacing.md },
  cancelText: { fontSize: typography.sizes.md, color: colors.muted },
});

const stageStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  icon: { width: 24, height: 24, alignItems: "center", justifyContent: "center" },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  check: { fontSize: 16, color: colors.success, fontWeight: typography.weights.bold },
  cross: { fontSize: 16, color: colors.error, fontWeight: typography.weights.bold },
  label: { fontSize: typography.sizes.md, color: colors.muted },
  labelDone: { color: colors.text },
  labelActive: { color: colors.accent, fontWeight: typography.weights.semibold },
});
