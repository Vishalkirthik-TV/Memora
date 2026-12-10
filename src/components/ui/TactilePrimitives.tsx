import { useCallback, useRef } from 'react';
import { Animated, StyleSheet, View, type ViewStyle } from 'react-native';

export function useTactileSpring(toScale = 0.97) {
  const scale = useRef(new Animated.Value(1)).current;

  const onPressIn = useCallback(() => {
    Animated.spring(scale, {
      toValue: toScale,
      useNativeDriver: true,
      speed: 40,
      bounciness: 6,
    }).start();
  }, [scale, toScale]);

  const onPressOut = useCallback(() => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 40,
      bounciness: 6,
    }).start();
  }, [scale]);

  return { scale, onPressIn, onPressOut };
}

export function getTactileShadow(
  shadowColor: string,
  opacity = 0.14,
  elevation = 2,
): ViewStyle {
  return {
    shadowColor,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: opacity,
    shadowRadius: 4,
    elevation,
  };
}

/**
 * Smooth multi-band overhead lighting simulation using pure React Native Views.
 * Tapered alpha bands avoid any harsh 50% horizontal seam while creating an
 * Apple-style overhead-lit vertical sheen and subtle lower depth.
 */
export function TactileOverheadLayers({
  intensity = 'accent',
}: {
  intensity?: 'accent' | 'surface';
}) {
  const isAccent = intensity === 'accent';
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View
        style={[
          styles.bandTopWide,
          {
            backgroundColor: isAccent
              ? 'rgba(255, 255, 255, 0.055)'
              : 'rgba(255, 255, 255, 0.025)',
          },
        ]}
      />
      <View
        style={[
          styles.bandTopMid,
          {
            backgroundColor: isAccent
              ? 'rgba(255, 255, 255, 0.05)'
              : 'rgba(255, 255, 255, 0.025)',
          },
        ]}
      />
      <View
        style={[
          styles.bandTopCrown,
          {
            backgroundColor: isAccent
              ? 'rgba(255, 255, 255, 0.04)'
              : 'rgba(255, 255, 255, 0.02)',
          },
        ]}
      />
      <View
        style={[
          styles.bandBottomWide,
          {
            backgroundColor: isAccent
              ? 'rgba(0, 0, 0, 0.04)'
              : 'rgba(0, 0, 0, 0.025)',
          },
        ]}
      />
      <View
        style={[
          styles.bandBottomLip,
          {
            backgroundColor: isAccent
              ? 'rgba(0, 0, 0, 0.05)'
              : 'rgba(0, 0, 0, 0.03)',
          },
        ]}
      />
    </View>
  );
}

/**
 * 1px inner top specular bevel cleanly clipped by the parent's borderRadius & overflow.
 */
export function TactileTopBevel({
  color,
  borderRadius,
}: {
  color: string;
  borderRadius: number;
}) {
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          borderTopWidth: 1,
          borderTopColor: color,
          borderRadius,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  bandTopWide: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '42%',
  },
  bandTopMid: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '25%',
  },
  bandTopCrown: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '12%',
  },
  bandBottomWide: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '32%',
  },
  bandBottomLip: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '14%',
  },
});
