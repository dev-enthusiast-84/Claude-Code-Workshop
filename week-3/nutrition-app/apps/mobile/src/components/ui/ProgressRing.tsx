import { memo, type ReactNode } from "react";
import { View } from "react-native";
import { useThemeColors } from "@/theme";

interface ProgressRingProps {
  /** Fraction 0..1 (clamped). */
  progress: number;
  /** Outer diameter in px. */
  size?: number;
  /** Stroke thickness in px. */
  thickness?: number;
  /** Hex color of the progress arc. */
  color: string;
  /** Hex color of the unfilled track. */
  trackColor?: string;
  /** Hex of the disc behind the center cut-out (the surface the ring sits on). */
  centerColor?: string;
  /** Centered content (e.g. remaining calories). */
  children?: ReactNode;
}

/**
 * Circular progress ring built entirely from Views — no react-native-svg
 * dependency (it isn't installed here).
 *
 * Standard half-disc rotation technique:
 * - The ring sits over a full colored disc (the "progress" color).
 * - Two semicircular overlays in the track color mask the unfilled portion.
 *   For 0–50% the right overlay rotates to reveal the arc; for 50–100% the
 *   right side is fully revealed and the left overlay rotates.
 * - A center disc punches out the middle, leaving only the stroke.
 *
 * This renders predictably across iOS/Android without clipping math.
 */
function ProgressRingImpl({
  progress,
  size = 168,
  thickness = 14,
  color,
  trackColor: trackColorProp,
  centerColor: centerColorProp,
  children,
}: ProgressRingProps) {
  const colors = useThemeColors();
  const trackColor = trackColorProp ?? colors.surfaceSubtle;
  const centerColor = centerColorProp ?? colors.surface;
  const pct = Math.max(0, Math.min(1, progress));
  const half = size / 2;
  const deg = pct * 360;

  // Right overlay covers the right semicircle until progress passes 50%.
  // Left overlay covers the left semicircle until progress passes 100%.
  const rightOverlayRotate = pct <= 0.5 ? deg : 180;
  const leftOverlayRotate = pct <= 0.5 ? 0 : deg - 180;

  // A half-circle (semicircle) overlay pinned to one side, rotating about center.
  const Overlay = ({
    side,
    rotate,
  }: {
    side: "left" | "right";
    rotate: number;
  }) => (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        width: half,
        height: size,
        left: side === "right" ? half : 0,
        top: 0,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: half,
          height: size,
          backgroundColor: trackColor,
          borderTopLeftRadius: side === "left" ? half : 0,
          borderBottomLeftRadius: side === "left" ? half : 0,
          borderTopRightRadius: side === "right" ? half : 0,
          borderBottomRightRadius: side === "right" ? half : 0,
          // Rotate around the full-circle center (the inner edge of this half).
          transform: [
            { translateX: side === "right" ? -half : half },
            { rotate: `${side === "right" ? rotate : rotate}deg` },
            { translateX: side === "right" ? half : -half },
          ],
        }}
      />
    </View>
  );

  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Full progress-colored disc. */}
      <View
        style={{
          position: "absolute",
          width: size,
          height: size,
          borderRadius: half,
          backgroundColor: color,
        }}
      />

      {/* Track overlays that mask the unfilled portion. */}
      <Overlay side="right" rotate={rightOverlayRotate} />
      <Overlay side="left" rotate={leftOverlayRotate} />

      {/* Center cut-out turns the disc into a ring stroke. */}
      <View
        style={{
          width: size - thickness * 2,
          height: size - thickness * 2,
          borderRadius: (size - thickness * 2) / 2,
          backgroundColor: centerColor,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {children}
      </View>
    </View>
  );
}

export const ProgressRing = memo(ProgressRingImpl);
