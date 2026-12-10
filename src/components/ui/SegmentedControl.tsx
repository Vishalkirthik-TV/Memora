import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../../ui/theme';
import { TactileTopBevel, getTactileShadow } from './TactilePrimitives';

export type SegmentedOption<T extends string = string> =
  | T
  | { value: T; label: string };

export interface SegmentedControlProps<T extends string = string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const TRACK_PADDING = 3;

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  disabled = false,
  size = 'md',
  style,
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  const theme = useTheme();
  const [trackWidth, setTrackWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;
  const initialized = useRef(false);

  const normalized = useMemo(
    () =>
      options.map(option =>
        typeof option === 'string'
          ? { value: option, label: option }
          : option,
      ),
    [options],
  );

  const selectedIndex = Math.max(
    0,
    normalized.findIndex(item => item.value === value),
  );
  const count = Math.max(1, normalized.length);
  const segmentWidth =
    trackWidth > TRACK_PADDING * 2
      ? (trackWidth - TRACK_PADDING * 2) / count
      : 0;

  useEffect(() => {
    if (segmentWidth <= 0) return;
    const target = selectedIndex * segmentWidth;
    if (!initialized.current) {
      translateX.setValue(target);
      initialized.current = true;
      return;
    }
    Animated.spring(translateX, {
      toValue: target,
      useNativeDriver: true,
      speed: 34,
      bounciness: 5,
    }).start();
  }, [selectedIndex, segmentWidth, translateX]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (Math.abs(nextWidth - trackWidth) > 0.5) {
      setTrackWidth(nextWidth);
    }
  };

  const trackHeight = size === 'sm' ? 34 : 38;
  const trackRadius = size === 'sm' ? 10 : 11;
  const pillRadius = trackRadius - 2;

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      onLayout={handleLayout}
      style={[
        styles.track,
        {
          height: trackHeight,
          borderRadius: trackRadius,
          backgroundColor: theme.dark ? '#1C1C1E' : '#E6E6EB',
          borderColor: theme.dark
            ? 'rgba(255, 255, 255, 0.08)'
            : 'rgba(0, 0, 0, 0.07)',
          opacity: disabled ? 0.55 : 1,
        },
        style,
      ]}
    >
      {segmentWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pillOuter,
            {
              backgroundColor: theme.dark ? '#343438' : theme.surface,
              ...getTactileShadow(
                theme.shadowColor,
                theme.dark ? 0.3 : 0.12,
                theme.dark ? 2 : 3,
              ),
              width: segmentWidth,
              height: trackHeight - TRACK_PADDING * 2 - 2,
              borderRadius: pillRadius,
              transform: [{ translateX }],
            },
          ]}
        >
          <View
            style={[
              styles.pillInner,
              {
                borderRadius: pillRadius,
                backgroundColor: theme.dark ? '#343438' : theme.surface,
                borderColor: theme.dark
                  ? 'rgba(255, 255, 255, 0.14)'
                  : 'rgba(0, 0, 0, 0.08)',
              },
            ]}
          >
            <TactileTopBevel
              color={
                theme.dark
                  ? 'rgba(255, 255, 255, 0.16)'
                  : 'rgba(255, 255, 255, 0.9)'
              }
              borderRadius={pillRadius}
            />
          </View>
        </Animated.View>
      )}

      {normalized.map((option, index) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            style={styles.segment}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                {
                  color: active ? theme.text : theme.muted,
                  fontWeight: active ? '700' : '500',
                  fontSize: size === 'sm' ? 13 : 14,
                },
              ]}
            >
              {option.label}
            </Text>
            {!active &&
              index < normalized.length - 1 &&
              selectedIndex !== index + 1 && (
                <View
                  pointerEvents="none"
                  style={[styles.separator, { backgroundColor: theme.line }]}
                />
              )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    padding: TRACK_PADDING,
    borderWidth: 1,
  },
  pillOuter: {
    position: 'absolute',
    left: TRACK_PADDING,
    top: TRACK_PADDING,
  },
  pillInner: {
    flex: 1,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  segment: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    position: 'relative',
  },
  label: {
    letterSpacing: -0.25,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  separator: {
    position: 'absolute',
    right: 0,
    top: '24%',
    bottom: '24%',
    width: StyleSheet.hairlineWidth,
    opacity: 0.7,
  },
});
