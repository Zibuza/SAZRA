import React from "react";
import { Tabs } from "expo-router";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { colors, typography } from "../../src/ui/theme";

type IconName = keyof typeof Ionicons.glyphMap;

function tabIcon(name: IconName, nameActive: IconName) {
  // eslint-disable-next-line react/display-name
  return (props: { focused: boolean; color: string; size: number }) => (
    <Ionicons
      name={props.focused ? nameActive : name}
      size={props.size}
      color={props.color}
    />
  );
}

export default function TabLayout() {
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.active,
        tabBarInactiveTintColor: colors.text,
        tabBarLabelStyle: {
          fontSize: typography.sizes.xs,
          fontWeight: typography.weights.semibold,
        },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingTop: 4,
        },
        headerStyle: { backgroundColor: colors.surface },
        headerTitleStyle: {
          fontSize: typography.sizes.xl,
          fontWeight: typography.weights.bold,
          color: colors.text,
        },
        headerTintColor: colors.text,
      }}
    >
      <Tabs.Screen
        name="week"
        options={{
          title: t("tabs.week"),
          headerShown: false,
          tabBarIcon: tabIcon("calendar-outline", "calendar") as never,
        }}
      />
      <Tabs.Screen
        name="shopping"
        options={{
          title: t("tabs.shopping"),
          tabBarIcon: tabIcon("cart-outline", "cart") as never,
        }}
      />
      <Tabs.Screen
        name="recipes"
        options={{
          title: t("tabs.recipes"),
          tabBarIcon: tabIcon("book-outline", "book") as never,
        }}
      />
      <Tabs.Screen
        name="pantry"
        options={{
          title: t("tabs.pantry"),
          tabBarIcon: tabIcon("cube-outline", "cube") as never,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("tabs.profile"),
          tabBarIcon: tabIcon("person-outline", "person") as never,
        }}
      />
    </Tabs>
  );
}
