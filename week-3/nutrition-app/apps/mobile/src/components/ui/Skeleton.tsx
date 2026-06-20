import { useEffect, useRef } from "react";
import { Animated, View } from "react-native";

interface SkeletonProps {
  className?: string;
}

/** A single shimmering placeholder block (pulsing opacity). */
export function Skeleton({ className = "" }: SkeletonProps) {
  const pulse = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.4,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={{ opacity: pulse }}
      className={`rounded-field bg-surface-subtle ${className}`}
    />
  );
}

/** A list of skeleton rows mimicking a food/log card while data loads. */
export function SkeletonRows({ count = 3 }: { count?: number }) {
  return (
    <View
      accessibilityLabel="Loading"
      accessibilityRole="progressbar"
      className="gap-2"
    >
      {Array.from({ length: count }).map((_, i) => (
        <View
          key={i}
          className="flex-row items-center rounded-card border border-line-subtle bg-surface p-3"
        >
          <View className="flex-1 gap-2">
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-2.5 w-1/3" />
          </View>
          <Skeleton className="h-8 w-14" />
        </View>
      ))}
    </View>
  );
}
