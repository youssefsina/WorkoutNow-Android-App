import { router, type Href } from "expo-router";
import { confirm } from "@/components/Confirm";
import { saveFailed, toast } from "@/components/Toast";
import type { FavoriteExercise, SessionHead } from "@/core/types";
import { tr } from "@/i18n";
import { isolate } from "@/i18n/bidi";
import { useLogStore } from "@/stores/log";
import { sessionName, shortDate } from "./format";

/** Opens a tab, also from the screens that sit on top of the tabs. */
export const openTab = (href: Href) => (router.canDismiss() ? router.dismissTo(href) : router.navigate(href));

/** Deletes one session, after asking. */
export function confirmDelete(s: SessionHead) {
  confirm({
    title: tr("mobile.log.deleteTitle"),
    body: tr("mobile.log.deleteBody", { name: isolate(sessionName(s)), date: shortDate(s.completedAt) }),
    action: tr("mobile.log.delete"),
    danger: true,
    onConfirm: () => void remove(s.id),
  });
}

async function remove(id: string) {
  try {
    if (await useLogStore.getState().removeSession(id)) toast(tr("mobile.log.deleted"));
  } catch {
    toast(tr("mobile.log.deleteFailed"));
  }
}

export async function unsave(f: FavoriteExercise) {
  try {
    await useLogStore.getState().removeFavorite(f.id);
    toast(tr("mobile.log.unsaved"));
  } catch (e) {
    saveFailed(e);
  }
}
