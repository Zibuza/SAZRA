import React, { useMemo } from "react";
import {
  SectionList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { useRouter } from "expo-router";
import type { BasketLine } from "../../../../../packages/core/src/pricing/basket";
import type { LineStatus, ShoppingLineState } from "../../../../../packages/core/src/shopping/session";
import type { IngredientCategory } from "../../../../../packages/core/src/types";
import { INGREDIENT_NAMES } from "../../data/localIngredientNames";
import { LOCAL_INGREDIENTS } from "../../data/localIngredients";
import { MoneyText } from "../../ui/MoneyText";
import { colors, spacing, typography, radius, cardStyle } from "../../ui/theme";

interface GroceryItem {
  line: BasketLine;
  nameKa: string;
  nameEn: string;
  category: IngredientCategory;
  lineStatus: LineStatus;
  paidTetri: number | null;
}

interface GrocerySection {
  title: string;
  data: GroceryItem[];
  sectionKey: "to_buy" | "at_home" | "bought";
}

interface GroceryListProps {
  lines: BasketLine[];
  lineStates: Map<string, ShoppingLineState>;
  hasUnavailable: boolean;
  /** Optional spending review card shown above the list header. */
  spendingHeader?: React.ReactNode;
}

const CATEGORY_ORDER: IngredientCategory[] = [
  "meat",
  "fish",
  "dairy",
  "vegetable",
  "fruit",
  "grain",
  "legume",
  "oil",
  "condiment",
  "spice",
  "beverage",
  "other",
];

const ingCategoryMap = new Map<string, IngredientCategory>(
  LOCAL_INGREDIENTS.map((i) => [i.id, i.category]),
);

function getEffectiveStatus(line: BasketLine, state: ShoppingLineState | undefined): LineStatus {
  if (line.packCount === 0) return "checked"; // pantry-covered
  return state?.status ?? "pending";
}

export function GroceryList({ lines, lineStates, hasUnavailable, spendingHeader }: GroceryListProps) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const isKa = i18n.language === "ka";

  const sections = useMemo<GrocerySection[]>(() => {
    const toBuy: GroceryItem[] = [];
    const atHome: GroceryItem[] = [];
    const bought: GroceryItem[] = [];

    for (const line of lines) {
      const names = INGREDIENT_NAMES.get(line.ingredientId);
      if (!names) continue;
      const category = ingCategoryMap.get(line.ingredientId) ?? "other";
      const state = lineStates.get(line.ingredientId);
      const lineStatus = getEffectiveStatus(line, state);

      const item: GroceryItem = {
        line,
        nameKa: names.ka,
        nameEn: names.en,
        category,
        lineStatus,
        paidTetri: state?.paidTetri ?? null,
      };

      if (line.packCount === 0) {
        atHome.push(item);
      } else if (lineStatus === "checked") {
        bought.push(item);
      } else {
        toBuy.push(item);
      }
    }

    const sortByCat = (a: GroceryItem, b: GroceryItem) =>
      CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);

    toBuy.sort(sortByCat);
    atHome.sort(sortByCat);
    bought.sort(sortByCat);

    const result: GrocerySection[] = [];
    if (toBuy.length > 0)
      result.push({ title: t("shopping.section_to_buy"), sectionKey: "to_buy", data: toBuy });
    if (atHome.length > 0)
      result.push({ title: t("shopping.section_at_home"), sectionKey: "at_home", data: atHome });
    if (bought.length > 0)
      result.push({ title: t("shopping.section_bought"), sectionKey: "bought", data: bought });
    return result;
  }, [lines, lineStates, t]);

  const totalItems = lines.filter((l) => l.packCount > 0).length;
  const boughtCount = [...lineStates.values()].filter(
    (s) => s.status === "checked",
  ).length;

  return (
    <SectionList
      sections={sections}
      keyExtractor={(item) => item.line.ingredientId}
      renderSectionHeader={({ section }) => (
        <Text style={styles.sectionHeader}>{section.title}</Text>
      )}
      renderItem={({ item }) => (
        <GroceryRow item={item} isKa={isKa} t={t} />
      )}
      ListHeaderComponent={
        <>
          {spendingHeader}
          <ListHeader
            boughtCount={boughtCount}
            totalItems={totalItems}
            hasUnavailable={hasUnavailable}
            t={t}
            onStartShopping={() => router.push("/(tabs)/shopping/mode")}
          />
        </>
      }
      contentContainerStyle={styles.list}
      stickySectionHeadersEnabled={false}
    />
  );
}

function ListHeader({
  boughtCount,
  totalItems,
  hasUnavailable,
  t,
  onStartShopping,
}: {
  boughtCount: number;
  totalItems: number;
  hasUnavailable: boolean;
  t: TFunction;
  onStartShopping: () => void;
}) {
  return (
    <View style={styles.header}>
      <Text style={styles.progressText}>
        {boughtCount}/{totalItems}
      </Text>
      {hasUnavailable && (
        <Text style={styles.partialNote}>{t("shopping.partial_note")}</Text>
      )}
      <TouchableOpacity style={styles.startBtn} onPress={onStartShopping} activeOpacity={0.8}>
        <Text style={styles.startBtnText}>{t("shopping.start_shopping")}</Text>
      </TouchableOpacity>
    </View>
  );
}

function GroceryRow({
  item,
  isKa,
  t,
}: {
  item: GroceryItem;
  isKa: boolean;
  t: TFunction;
}) {
  const name = isKa ? item.nameKa : item.nameEn;
  const { line, lineStatus, paidTetri } = item;

  return (
    <View style={[styles.row, lineStatus === "checked" && styles.rowBought]}>
      <View style={styles.rowLeft}>
        <StatusDot status={lineStatus} />
        <View style={styles.rowText}>
          <Text
            style={[
              styles.productName,
              lineStatus === "checked" && styles.productNameBought,
            ]}
            numberOfLines={1}
          >
            {name}
          </Text>
          <Text style={styles.packLabel}>
            {t("shopping.packs", { count: line.packCount })}
          </Text>
        </View>
      </View>
      <View style={styles.rowRight}>
        {lineStatus === "checked" && paidTetri !== null ? (
          <MoneyText tetri={paidTetri} size="sm" />
        ) : (
          <MoneyText tetri={line.lineTetri} size="sm" />
        )}
        {lineStatus === "not_available" && (
          <Text style={styles.unavailableBadge}>{t("shopping.not_available_badge")}</Text>
        )}
      </View>
    </View>
  );
}

function StatusDot({ status }: { status: LineStatus }) {
  const color =
    status === "checked"
      ? colors.success
      : status === "not_available"
        ? colors.error
        : colors.border;
  return (
    <View
      style={[styles.dot, { borderColor: color, backgroundColor: status === "checked" ? color : "transparent" }]}
      accessibilityLabel={status}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  header: {
    paddingVertical: spacing.lg,
    gap: spacing.sm,
  },
  progressText: {
    fontSize: typography.sizes.md,
    color: colors.muted,
    fontWeight: typography.weights.medium,
  },
  partialNote: {
    fontSize: typography.sizes.sm,
    color: colors.error,
  },
  startBtn: {
    backgroundColor: colors.warn,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    alignItems: "center",
    marginTop: spacing.sm,
    minHeight: 48,
    justifyContent: "center",
  },
  startBtnText: {
    color: colors.surface,
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.semibold,
  },
  sectionHeader: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.accent,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  row: {
    ...cardStyle,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.xs,
    padding: spacing.md,
  },
  rowBought: {
    opacity: 0.6,
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: spacing.sm,
  },
  rowText: {
    flex: 1,
  },
  rowRight: {
    alignItems: "flex-end",
    gap: spacing.xs,
  },
  productName: {
    fontSize: typography.sizes.md,
    color: colors.text,
    fontWeight: typography.weights.medium,
  },
  productNameBought: {
    textDecorationLine: "line-through",
    color: colors.muted,
  },
  packLabel: {
    fontSize: typography.sizes.xs,
    color: colors.muted,
  },
  unavailableBadge: {
    fontSize: typography.sizes.xs,
    color: colors.error,
    fontWeight: typography.weights.medium,
  },
  dot: {
    width: 20,
    height: 20,
    borderRadius: radius.full,
    borderWidth: 2,
  },
});
