import type { ReactNode } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ColorValue,
  type TextInputProps,
} from 'react-native';
import {
  TactileButton,
  TactileInput,
  TactileOverheadLayers,
  TactileTopBevel,
  getTactileShadow,
  useTactileSpring,
} from '../components/ui';
import { useTheme } from './theme';

export type IconName = keyof typeof Ionicons.glyphMap;

export function Icon({
  name,
  size = 22,
  color,
}: {
  name: IconName;
  size?: number;
  color: ColorValue;
}) {
  return <Ionicons name={name} size={size} color={color} accessible={false} />;
}

export function Title({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <Text
      accessibilityRole="header"
      style={[styles.title, { color: theme.text }]}
    >
      {children}
    </Text>
  );
}

export function Section({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <Text
      accessibilityRole="header"
      style={[styles.section, { color: theme.text }]}
    >
      {children}
    </Text>
  );
}

export function Body({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Text style={[styles.body, { color: theme.muted }]}>{children}</Text>;
}

export function Button({
  label,
  icon,
  onPress,
  variant = 'primary',
  disabled = false,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
}) {
  const theme = useTheme();
  const mappedVariant = variant === 'danger' ? 'destructive' : variant;
  const iconColor =
    variant === 'primary' || variant === 'danger'
      ? theme.onAccent
      : theme.accent;

  return (
    <TactileButton
      label={label}
      variant={mappedVariant}
      size="lg"
      disabled={disabled}
      onPress={onPress}
      leadingIcon={icon ? <Icon name={icon} size={20} color={iconColor} /> : undefined}
    />
  );
}

export function IconButton({
  label,
  icon,
  onPress,
  disabled,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const { scale, onPressIn, onPressOut } = useTactileSpring(0.95);

  return (
    <Animated.View
      style={[
        !disabled && {
          backgroundColor: theme.surface,
          ...getTactileShadow(
            theme.shadowColor,
            theme.dark ? 0.24 : 0.1,
            theme.dark ? 2 : 3,
          ),
        },
        { borderRadius: 999, transform: [{ scale }] },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabled}
        style={[
          styles.iconButton,
          {
            backgroundColor: theme.surface,
            borderColor: theme.cardBorder,
            opacity: disabled ? 0.5 : 1,
          },
        ]}
      >
        <TactileTopBevel color={theme.specular} borderRadius={999} />
        <Icon name={icon} size={20} color={theme.accent} />
      </Pressable>
    </Animated.View>
  );
}

export function Choice({
  label,
  active,
  onPress,
  disabled,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const { scale, onPressIn, onPressOut } = useTactileSpring(0.97);

  const chipBg = active ? theme.primaryOrange : theme.surface;
  return (
    <Animated.View
      style={[
        !disabled && {
          backgroundColor: chipBg,
          ...getTactileShadow(
            theme.shadowColor,
            theme.dark ? 0.2 : 0.08,
            theme.dark ? 2 : 2,
          ),
        },
        { borderRadius: 999, transform: [{ scale }] },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: active, disabled }}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabled}
        style={[
          styles.choice,
          {
            borderColor: active ? theme.controlBorder : theme.cardBorder,
            backgroundColor: active ? theme.primaryOrange : theme.surface,
            opacity: disabled ? 0.5 : 1,
          },
        ]}
      >
        {active && <TactileOverheadLayers intensity="accent" />}
        <TactileTopBevel
          color={active ? theme.bevelAccent : theme.specular}
          borderRadius={999}
        />
        <Text
          style={[
            styles.choiceLabel,
            { color: active ? theme.onAccent : theme.muted },
          ]}
        >
          {active ? (
            <>
              <Icon name="checkmark" size={14} color={theme.onAccent} />{' '}
            </>
          ) : null}
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export function Field({
  icon,
  ...input
}: TextInputProps & { icon?: IconName }) {
  const theme = useTheme();
  return (
    <TactileInput
      leading={icon ? <Icon name={icon} size={20} color={theme.muted} /> : undefined}
      {...input}
    />
  );
}

export function Notice({
  children,
  announce = true,
}: {
  children: ReactNode;
  announce?: boolean;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.noticeWrap,
        {
          backgroundColor: theme.sand,
          borderColor: theme.cardBorder,
        },
      ]}
    >
      <TactileTopBevel color={theme.specular} borderRadius={14} />
      <Text
        accessibilityLiveRegion={announce ? 'polite' : 'none'}
        style={[styles.notice, { color: theme.sandText }]}
      >
        {children}
      </Text>
    </View>
  );
}

export function Choices({ children }: { children: ReactNode }) {
  return <View style={styles.choices}>{children}</View>;
}

const styles = StyleSheet.create({
  title: { fontSize: 36, fontWeight: '700', letterSpacing: -0.9 },
  section: { fontSize: 22, fontWeight: '700', letterSpacing: -0.3 },
  body: { fontSize: 16, lineHeight: 22 },
  iconButton: {
    position: 'relative',
    overflow: 'hidden',
    width: 40,
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  choices: { flexDirection: 'row', gap: 7, flexWrap: 'wrap' },
  choice: {
    position: 'relative',
    overflow: 'hidden',
    minHeight: 36,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7,
    justifyContent: 'center',
  },
  choiceLabel: { fontSize: 14, fontWeight: '600', letterSpacing: -0.2 },
  noticeWrap: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  notice: { fontSize: 15, lineHeight: 21, fontWeight: '500' },
});

export type VoiceControls = {
  active: boolean;
  enabled: boolean;
  heard: string;
  onPress: () => void;
  actionLabel?: string;
  setupLabel?: string;
  onSetup?: () => void;
  announceStatus?: boolean;
};

export function VoiceButton({
  voice,
  label,
  disabled,
}: {
  voice: VoiceControls;
  label: string;
  disabled?: boolean;
}) {
  return (
    <>
      <Button
        label={voice.active ? voice.actionLabel ?? 'Finish listening' : label}
        icon="mic-outline"
        variant="secondary"
        disabled={disabled || !voice.enabled}
        onPress={voice.onPress}
      />
      {voice.active && (
        <Notice announce={voice.announceStatus}>
          {voice.heard || 'Listening…'}
        </Notice>
      )}
      {voice.setupLabel && voice.onSetup && (
        <Button
          label={voice.setupLabel}
          variant="secondary"
          disabled={disabled}
          onPress={voice.onSetup}
        />
      )}
    </>
  );
}
