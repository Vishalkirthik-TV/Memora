import { useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../../ui/theme';
import {
  TactileOverheadLayers,
  TactileTopBevel,
  getTactileShadow,
} from './TactilePrimitives';

export interface TactileSliderProps {
  value: number;
  onValueChange: (value: number) => void;
  onSlidingComplete?: (value: number) => void;
  minimumValue?: number;
  maximumValue?: number;
  step?: number;
  height?: number;
  borderRadius?: number;
  label?: string;
  showValue?: boolean;
  formatValue?: (value: number) => string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

function clampAndStep(
  raw: number,
  min: number,
  max: number,
  step?: number,
): number {
  const clamped = Math.min(max, Math.max(min, raw));
  if (!step || step <= 0) return clamped;
  const stepped = Math.round((clamped - min) / step) * step + min;
  return Math.min(max, Math.max(min, Number(stepped.toFixed(6))));
}

export function TactileSlider({
  value,
  onValueChange,
  onSlidingComplete,
  minimumValue = 0,
  maximumValue = 100,
  step = 1,
  height = 30,
  borderRadius = 12,
  label,
  showValue = true,
  formatValue,
  disabled = false,
  style,
  accessibilityLabel,
}: TactileSliderProps) {
  const theme = useTheme();
  const [trackWidth, setTrackWidth] = useState(0);
  const trackWidthRef = useRef(0);
  const startRatioRef = useRef(0);
  const latestPropsRef = useRef({
    value,
    minimumValue,
    maximumValue,
    step,
    disabled,
    onValueChange,
    onSlidingComplete,
  });
  latestPropsRef.current = {
    value,
    minimumValue,
    maximumValue,
    step,
    disabled,
    onValueChange,
    onSlidingComplete,
  };

  const span = Math.max(0.0001, maximumValue - minimumValue);
  const normalized = Math.min(1, Math.max(0, (value - minimumValue) / span));

  const valueFromRatio = (ratio: number) => {
    const { minimumValue: min, maximumValue: max, step: s } = latestPropsRef.current;
    const clampedRatio = Math.min(1, Math.max(0, ratio));
    return clampAndStep(min + clampedRatio * (max - min), min, max, s);
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !latestPropsRef.current.disabled,
        onMoveShouldSetPanResponder: () => !latestPropsRef.current.disabled,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: event => {
          const width = trackWidthRef.current;
          if (width <= 0 || latestPropsRef.current.disabled) return;
          const ratio = Math.min(
            1,
            Math.max(0, event.nativeEvent.locationX / width),
          );
          startRatioRef.current = ratio;
          const next = valueFromRatio(ratio);
          latestPropsRef.current.onValueChange(next);
        },
        onPanResponderMove: (_event, gestureState) => {
          const width = trackWidthRef.current;
          if (width <= 0 || latestPropsRef.current.disabled) return;
          const ratio = startRatioRef.current + gestureState.dx / width;
          const next = valueFromRatio(ratio);
          latestPropsRef.current.onValueChange(next);
        },
        onPanResponderRelease: (_event, gestureState) => {
          const width = trackWidthRef.current;
          if (width <= 0 || latestPropsRef.current.disabled) return;
          const ratio = startRatioRef.current + gestureState.dx / width;
          const next = valueFromRatio(ratio);
          latestPropsRef.current.onValueChange(next);
          latestPropsRef.current.onSlidingComplete?.(next);
        },
      }),
    [],
  );

  const handleLayout = (event: LayoutChangeEvent) => {
    const w = event.nativeEvent.layout.width;
    trackWidthRef.current = w;
    if (Math.abs(w - trackWidth) > 0.5) {
      setTrackWidth(w);
    }
  };

  const handleAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (disabled) return;
    const delta = step > 0 ? step : span / 10;
    if (event.nativeEvent.actionName === 'increment') {
      const next = clampAndStep(value + delta, minimumValue, maximumValue, step);
      onValueChange(next);
      onSlidingComplete?.(next);
    } else if (event.nativeEvent.actionName === 'decrement') {
      const next = clampAndStep(value - delta, minimumValue, maximumValue, step);
      onValueChange(next);
      onSlidingComplete?.(next);
    }
  };

  const fillWidth = trackWidth > 0 ? normalized * trackWidth : 0;
  const formatted = formatValue
    ? formatValue(value)
    : String(Math.round(value * 100) / 100);

  return (
    <View style={[styles.container, style]}>
      {(label || showValue) && (
        <View style={styles.headerRow}>
          {label ? (
            <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
          ) : (
            <View />
          )}
          {showValue ? (
            <Text style={[styles.valueText, { color: theme.muted }]}>
              {formatted}
            </Text>
          ) : null}
        </View>
      )}

      <View
        style={[
          {
            backgroundColor: theme.recessed,
            borderRadius,
            ...getTactileShadow(
              theme.shadowColor,
              theme.dark ? 0.24 : 0.1,
              theme.dark ? 2 : 2,
            ),
          },
        ]}
      >
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={accessibilityLabel ?? label ?? 'Slider'}
          accessibilityValue={{
            min: minimumValue,
            max: maximumValue,
            now: value,
            text: formatted,
          }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={handleAccessibilityAction}
          onLayout={handleLayout}
          {...panResponder.panHandlers}
          style={[
            styles.track,
            {
              height,
              borderRadius,
              backgroundColor: theme.recessed,
              borderColor: theme.controlBorder,
              opacity: disabled ? 0.5 : 1,
            },
          ]}
        >
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.trackBevel,
              {
                borderRadius,
                borderTopColor: theme.dark
                  ? 'rgba(0, 0, 0, 0.35)'
                  : 'rgba(0, 0, 0, 0.08)',
              },
            ]}
          />

          {fillWidth > 0 && (
            <View
              pointerEvents="none"
              style={[
                styles.fill,
                {
                  width: fillWidth,
                  backgroundColor: theme.primaryOrange,
                },
              ]}
            >
              <TactileOverheadLayers intensity="accent" />
              <TactileTopBevel
                color={theme.bevelAccent}
                borderRadius={borderRadius}
              />
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  valueText: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.2,
  },
  track: {
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 1,
    justifyContent: 'center',
  },
  trackBevel: {
    borderTopWidth: 1,
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    overflow: 'hidden',
  },
});
