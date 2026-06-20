import { memo, useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useThemeColors } from "@/theme";

interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  /** Debounce (ms) before propagating changes upward for filtering. */
  debounceMs?: number;
}

/**
 * Search input for filtering food lists. Keeps an instant local value for a
 * responsive field while debouncing the upward `onChangeText` so list filtering
 * (a potentially expensive derive) doesn't run on every keystroke.
 */
function SearchBarImpl({
  value,
  onChangeText,
  placeholder = "Search foods...",
  debounceMs = 200,
}: SearchBarProps) {
  const colors = useThemeColors();
  const [local, setLocal] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep local text in sync if the parent resets the value externally.
  useEffect(() => {
    setLocal(value);
  }, [value]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  function handleChange(next: string) {
    setLocal(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => onChangeText(next), debounceMs);
  }

  function clear() {
    setLocal("");
    if (timer.current) clearTimeout(timer.current);
    onChangeText("");
  }

  return (
    <View className="px-gutter">
      <View className="flex-row items-center rounded-field border border-line bg-surface px-3">
        <Text className="mr-2 text-bodyLg text-content-muted">🔍</Text>
        <TextInput
          value={local}
          onChangeText={handleChange}
          placeholder={placeholder}
          placeholderTextColor={colors.contentMuted}
          selectionColor={colors.brand}
          autoCorrect={false}
          autoCapitalize="none"
          accessibilityLabel="Search foods"
          className="flex-1 py-3 text-bodyLg text-content"
        />
        {local.length > 0 ? (
          <Pressable
            onPress={clear}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={8}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
            className="h-7 w-7 items-center justify-center rounded-pill bg-surface-subtle"
          >
            <Text className="text-body font-bold text-content-muted">×</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export const SearchBar = memo(SearchBarImpl);
