import { router } from "expo-router";
import { confirm } from "@/components/Confirm";
import { toast } from "@/components/Toast";
import { findSplit } from "@/core/plan";
import type { Split, SplitDay } from "@/core/splits";
import { tr } from "@/i18n";
import { useProfileStore } from "@/stores/profile";
import { useTrainStore } from "@/stores/train";

/** Opens a split day in the Train flow, built with the equipment already chosen there. */
export function trainDay(day: SplitDay) {
  useTrainStore.getState().loadPlan(day);
  router.navigate("/");
}

/** Follows a split. Asks first when it would replace another plan, because the plan starts over. */
export function follow(split: Split) {
  const { profile, followPlan } = useProfileStore.getState();
  const current = findSplit(profile.plan);
  const go = () => {
    followPlan(split.id);
    toast(tr("mobile.splits.followed", { name: split.name }));
  };
  if (!current) return go();
  confirm({ title: tr("mobile.splits.switchTitle", { name: split.name }), body: tr("mobile.splits.switchBody", { current: current.name }), action: tr("mobile.splits.switch"), onConfirm: go });
}

export function stopFollowing(split: Split) {
  confirm({
    title: tr("mobile.splits.stopTitle", { name: split.name }),
    body: tr("mobile.splits.stopBody"),
    action: tr("mobile.splits.stop"),
    danger: true,
    onConfirm: () => useProfileStore.getState().stopPlan(),
  });
}
