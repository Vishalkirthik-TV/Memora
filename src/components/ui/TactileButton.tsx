import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../../ui/theme';
import {
  TactileOverheadLayers,
  TactileTopBevel,
  getTactileShadow,
  useTactileSpring,
} from './TactilePrimitives';

export type TactileButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';
export type TactileButtonSize = 'sm' | 'md' | 'lg';

export interface TactileButtonProps {
  label: string;
  onPress: () => void;
  variant?: TactileButtonVariant;
  size?: TactileButtonSize;
  disabled?: boolean;
  loading?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

const sizeSpecs: Record<
  TactileButtonSize,
  { height: number; borderRadius: number; paddingHorizontal: number; fontSize: number; gap: number }
> = {
  sm: { height: 34, borderRadius: 9, paddingHorizontal: 12, fontSize: 14, gap: 6 },
  md: { height: 44, borderRadius: 12, paddingHorizontal: 16, fontSize: 16, gap: 8 },
  lg: { height: 52, borderRadius: 14, paddingHorizontal: 20, fontSize: 17, gap: 9 },
};

export function TactileButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  leadingIcon,
  trailingIcon,
  fullWidth = false,
  style,
  textStyle,
  accessibilityLabel,
  testID,
}: TactileButtonProps) {
  const theme = useTheme();
  const { scale, onPressIn, onPressOut } = useTactileSpring(0.97);
  const spec = sizeSpecs[size];
  const isDisabled = disabled || loading;

  const isPrimary = variant === 'primary';
  const isSecondary = variant === 'secondary';
  const isGhost = variant === 'ghost';
  const isDestructive = variant === 'destructive';

  const backgroundColor = isPrimary
    ? theme.primaryOrange
    : isDestructive
      ? theme.dangerFill
      : isSecondary
        ? theme.surfaceSecondary
        : 'transparent';

  const textColor =
    isPrimary || isDestructive
      ? theme.onAccent
      : isSecondary
        ? theme.text
        : theme.primaryOrange;

  const bevelColor =
    isPrimary || isDestructive
      ? theme.bevelAccent
      : isSecondary
        ? theme.bevelSurface
        : 'transparent';

  const hasElevation = !isGhost && !isDisabled;

  return (
    <Animated.View
      style={[
        fullWidth && styles.fullWidth,
        hasElevation && {
          backgroundColor,
          ...getTactileShadow(
            theme.shadowColor,
            theme.dark ? 0.24 : 0.12,
            theme.dark ? 2 : 3,
          ),
        },
        { borderRadius: spec.borderRadius, transform: [{ scale }] },
        style,
      ]}
    >
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        disabled={isDisabled}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={({ pressed }) => [
          styles.surface,
          {
            height: spec.height,
            borderRadius: spec.borderRadius,
            paddingHorizontal: spec.paddingHorizontal,
            gap: spec.gap,
            backgroundColor,
            borderWidth: isGhost ? 0 : 1,
            borderColor: isGhost ? 'transparent' : theme.controlBorder,
            opacity: isDisabled ? 0.5 : 1,
          },
          pressed && isGhost && { backgroundColor: theme.pressOverlay },
        ]}
      >
        {(isPrimary || isDestructive) && <TactileOverheadLayers intensity="accent" />}
        {isSecondary && <TactileOverheadLayers intensity="surface" />}
        {!isGhost && (
          <TactileTopBevel color={bevelColor} borderRadius={spec.borderRadius} />
        )}

        {loading ? (
          <ActivityIndicator size="small" color={textColor} />
        ) : (
          leadingIcon && <View style={styles.iconSlot}>{leadingIcon}</View>
        )}

        <Text
          numberOfLines={1}
          style={[
            styles.label,
            { fontSize: spec.fontSize, color: textColor },
            textStyle,
          ]}
        >
          {label}
        </Text>

        {!loading && trailingIcon ? (
          <View style={styles.iconSlot}>{trailingIcon}</View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fullWidth: {
    width: '100%',
  },
  surface: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontWeight: '600',
    letterSpacing: -0.3,
    textAlign: 'center',
    flexShrink: 1,
  },
});
