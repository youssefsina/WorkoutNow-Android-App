import { useMemo } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ExerciseImage } from "@/components/ExerciseImage";
import { Icon } from "@/components/icons/Icon";
import { Text } from "@/components/ui/Text";
import { muscleLabel } from "@/core/muscles";
import type { FavoriteExercise } from "@/core/types";
import { primaryMuscle } from "@/data/exerciseText";
import { useExerciseName } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { openScreen } from "@/lib/nav";
import { useLogStore } from "@/stores/log";
import { unsave } from "./actions";
import { EmptySaved } from "./Empty";
import { SubScreen } from "./SubScreen";

/** Exercises saved from their detail screen, latest first. */
export function SavedScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const favorites = useLogStore((s) => s.favorites);
  // An empty cell keeps a last single card at half width.
  const cells = useMemo<(FavoriteExercise | null)[]>(() => (favorites.length % 2 ? [...favorites, null] : favorites), [favorites]);
  return (
    <SubScreen title={t("log.saved")} detail={favorites.length ? t("mobile.log.savedCount", { count: favorites.length }) : undefined} testID="screen-saved">
      <FlatList
        data={cells}
        numColumns={2}
        keyExtractor={(f) => f?.id ?? "empty"}
        renderItem={({ item }) => (item ? <SavedCard exercise={item} /> : <View className="flex-1" />)}
        columnWrapperStyle={{ gap: 8 }}
        contentContainerStyle={{ gap: 8, padding: 16, paddingBottom: insets.bottom + 24 }}
        ListEmptyComponent={EmptySaved}
        testID="saved-list"
      />
    </SubScreen>
  );
}

function SavedCard({ exercise: f }: { exercise: FavoriteExercise }) {
  const t = useT();
  const name = useExerciseName()(f.id, f.name);
  const muscle = f.focus ?? primaryMuscle(f.id);
  return (
    <View className="flex-1 overflow-hidden rounded-3xl border border-line bg-surface/80" testID={`saved-${f.id}`}>
      <Pressable
        onPress={() => openScreen({ pathname: "/exercise/[id]", params: { id: f.id } })}
        accessibilityRole="button"
        accessibilityLabel={[name, muscle && muscleLabel(muscle)].filter(Boolean).join(", ")}
        className="active:opacity-80"
        testID={`saved-${f.id}-open`}
      >
        <ExerciseImage id={f.id} size="fill" rounded={0} />
        <View className="p-3 pe-12">
          <Text variant="label" numberOfLines={3}>
            {name}
          </Text>
          {muscle ? <Text variant="small">{muscleLabel(muscle)}</Text> : null}
        </View>
      </Pressable>
      <Pressable
        onPress={() => void unsave(f)}
        accessibilityRole="button"
        accessibilityLabel={t("log.removeSaved", { name })}
        testID={`saved-${f.id}-remove`}
        className="absolute bottom-0 end-0 h-12 w-12 items-center justify-center active:opacity-60"
      >
        <Icon name="heart" size={17} color="ember" filled />
      </Pressable>
    </View>
  );
}
