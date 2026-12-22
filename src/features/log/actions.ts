import { router, type Href } from "expo-router";
import { Alert } from "react-native";
import { toast } from "@/components/Toast";
import type { FavoriteExercise, SessionHead } from "@/core/types";
import { tr } from "@/i18n";
import { isolate } from "@/i18n/bidi";
import { useLogStore } from "@/stores/log";
import { sessionName, shortDate } from "./format";

/** Opens a tab, also from the screens that sit on top of the tabs. */
export const openTab = (href: Href) => (router.canDismiss() ? router.dismissTo(href) : router.navigate(href));

/** Deletes one session, after asking. */
export function confirmDelete(s: SessionHead) {
  Alert.alert(tr("mobile.log.deleteTitle"), tr("mobile.log.deleteBody", { name: isolate(sessionName(s)), date: shortDate(s.completedAt) }), [
    { text: tr("common.cancel"), style: "cancel" },
    { text: tr("mobile.log.delete"), style: "destructive", onPress: () => remove(s.id) },
  ]);
}

async function remove(id: string) {
  try {
    if (await useLogStore.getState().removeSession(id)) toast(tr("mobile.log.deleted"));
  } catch {
    toast(tr("mobile.log.deleteFailed"));
  }
}

export async function unsave(f: FavoriteExercise) {
  await useLogStore.getState().removeFavorite(f.id);
  toast(tr("mobile.log.unsaved"));
}
