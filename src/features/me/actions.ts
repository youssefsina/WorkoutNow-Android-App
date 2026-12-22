import { goalInfo, type ProfileGoal } from "@/core/profile";
import { openScreen } from "@/lib/nav";
import { useProfileStore } from "@/stores/profile";
import { useTrainStore } from "@/stores/train";

export const editProfile = () => openScreen("/profile");

/** The one goal of the app: daily targets, the cardio suggestion and the sets and reps in Train follow it. */
export function chooseGoal(key: ProfileGoal) {
  useProfileStore.getState().update({ goal: key, onboarded: true });
  const train = useTrainStore.getState();
  const goal = goalInfo(key)!.train;
  // A split day that is being prepared has its own goal.
  if (train.goal === goal || train.title) return;
  train.setGoal(goal);
  // A workout that is already there is built again, which opens its step: stay where the user was.
  if (train.step !== 2) useTrainStore.getState().setStep(train.step);
}
