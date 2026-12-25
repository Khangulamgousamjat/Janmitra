import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";

const SPOKES = Array.from({ length: 24 }, (_, idx) => idx * 15);

/**
 * Faint 24-Spoke Ashoka Chakra Watermark Backdrop (APR-049 / MOB-B16).
 * Background motif ONLY — pointerEvents="none", accessible={false}.
 */
export function AshokaChakraBackdrop({ size = 340, opacity = 0.055 }: { size?: number; opacity?: number }) {
  return (
    <View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={styles.overlay}
    >
      <Svg width={size} height={size} viewBox="0 0 200 200" opacity={opacity}>
        <Circle cx="100" cy="100" r="98" stroke="#6E5557" strokeWidth="1.5" fill="none" />
        <Circle cx="100" cy="100" r="84" stroke="#6E5557" strokeWidth="1" fill="none" />
        <Circle cx="100" cy="100" r="16" stroke="#6E5557" strokeWidth="1.5" fill="none" />
        <Circle cx="100" cy="100" r="6" fill="#6E5557" />
        {SPOKES.map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const x1 = 100 + Math.cos(rad) * 16;
          const y1 = 100 + Math.sin(rad) * 16;
          const x2 = 100 + Math.cos(rad) * 84;
          const y2 = 100 + Math.sin(rad) * 84;
          return (
            <Line
              key={deg}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#6E5557"
              strokeWidth="1"
            />
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
});
