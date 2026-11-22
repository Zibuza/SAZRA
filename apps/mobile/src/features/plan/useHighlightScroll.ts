import type React from "react";
import { useCallback, useEffect, useRef } from "react";
import type { ScrollView } from "react-native";
import type { SerializedCookSlot } from "../../store";

/**
 * Arriving from the shopping list with ?highlightSlot: open the swap sheet for that slot once per
 * request and scroll its day into view (now if the day is laid out, else on its first layout).
 */
export function useHighlightScroll(
  highlightSlot: string | null,
  highlightCookSlot: SerializedCookSlot | null,
  openSwap: (slot: SerializedCookSlot) => void,
) {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const dayY = useRef(new Map<string, number>());
  const openedFor = useRef<string | null>(null);
  const scrolledFor = useRef<string | null>(null);
  const highlightDate = highlightCookSlot?.date ?? null;

  useEffect(() => {
    if (!highlightSlot) {
      openedFor.current = null;
      scrolledFor.current = null;
      return;
    }
    if (openedFor.current === highlightSlot || !highlightCookSlot) return;
    openedFor.current = highlightSlot;
    openSwap(highlightCookSlot);
    const y = highlightDate ? dayY.current.get(highlightDate) : undefined;
    if (y !== undefined) {
      scrolledFor.current = highlightSlot;
      scrollRef.current?.scrollTo({ y, animated: true });
    }
  }, [highlightSlot, highlightCookSlot, highlightDate, openSwap]);

  const onDayLayout = useCallback(
    (date: string, y: number) => {
      dayY.current.set(date, y);
      if (date === highlightDate && highlightSlot && scrolledFor.current !== highlightSlot) {
        scrolledFor.current = highlightSlot;
        scrollRef.current?.scrollTo({ y, animated: true });
      }
    },
    [highlightDate, highlightSlot],
  );

  return { scrollRef, onDayLayout };
}
