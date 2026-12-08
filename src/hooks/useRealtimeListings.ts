"use client";

import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { PublicFoundItem, PublicLostReport } from "@/types/database";

export type RealtimeConnectionState = "live" | "connecting" | "offline";

export function useRealtimeListings<
  T extends PublicLostReport | PublicFoundItem
>(
  table: "lost_reports" | "found_items",
  initialItems: T[],
  options?: { includeHidden?: boolean; includeArchived?: boolean }
) {
  const [items, setItems] = useState<T[]>(initialItems);
  const [connectionState, setConnectionState] =
    useState<RealtimeConnectionState>("connecting");
  const [lastLiveEventAt, setLastLiveEventAt] = useState<string | null>(null);

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setConnectionState("offline");
      return;
    }

    const includeHidden = options?.includeHidden ?? false;
    const includeArchived = options?.includeArchived ?? false;

    const isVisibleRow = (row: T) => {
      if (!includeHidden && row.is_hidden) return false;
      if (!includeArchived && row.status === "archived") return false;
      return true;
    };

    const channel = supabase
      .channel(`realtime:${table}:${includeHidden ? "admin" : "public"}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table,
        },
        (payload) => {
          setLastLiveEventAt(new Date().toISOString());

          if (payload.eventType === "INSERT") {
            const inserted = payload.new as T;
            if (!isVisibleRow(inserted)) return;
            setItems((prev) => {
              if (prev.some((item) => item.id === inserted.id)) return prev;
              return [inserted, ...prev];
            });
          } else if (payload.eventType === "UPDATE") {
            const updated = payload.new as T;
            setItems((prev) => {
              const visible = isVisibleRow(updated);
              const exists = prev.some((item) => item.id === updated.id);
              if (!visible) {
                return prev.filter((item) => item.id !== updated.id);
              }
              if (!exists) {
                return [updated, ...prev];
              }
              return prev.map((item) =>
                item.id === updated.id ? { ...item, ...updated } : item
              );
            });
          } else if (payload.eventType === "DELETE") {
            const deletedId = (payload.old as { id?: string } | null)?.id;
            if (!deletedId) return;
            setItems((prev) => prev.filter((item) => item.id !== deletedId));
          }
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setConnectionState("live");
        } else if (
          status === "CLOSED" ||
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT"
        ) {
          setConnectionState("offline");
        } else {
          setConnectionState("connecting");
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [table, options?.includeHidden, options?.includeArchived]);

  return { items, setItems, connectionState, lastLiveEventAt };
}
