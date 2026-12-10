import { createContext, useContext, type ReactNode, type RefObject } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import {
  Platform, Pressable, StyleSheet, Text, TextInput, View,
  type ColorValue, type TextInputProps,
} from 'react-native';
import { useTheme } from './theme';

export type IconName = keyof typeof Ionicons.glyphMap;

export const GlassTargetContext = createContext<RefObject<View | null> | null>(null);

export function GlassBackdrop() {
  const theme = useTheme();
  const blurTarget = useContext(GlassTargetContext);
  return (
    <BlurView
      pointerEvents="none"
      blurTarget={blurTarget ?? undefined}
      intensity={theme.dark ? 38 : 58}
      tint={Platform.OS === 'ios'
        ? theme.dark ? 'systemThinMaterialDark' : 'systemThinMaterialLight'
        : theme.dark ? 'dark' : 'light'}
      blurMethod={Platform.OS === 'android' && blurTarget ? 'dimezisBlurViewSdk31Plus' : 'none'}
      style={StyleSheet.absoluteFill}
    />
  );
}

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color: ColorValue }) {
  return <Ionicons name={name} size={size} color={color} accessible={false} />;
}

export function Title({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{children}</Text>;
}

export function Section({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Text accessibilityRole="header" style={[styles.section, { color: theme.text }]}>{children}</Text>;
}

export function Body({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Text style={[styles.body, { color: theme.muted }]}>{children}</Text>;
}

export function Button({ label, icon, onPress, variant = 'primary', disabled = false }: {
  label: string; icon?: IconName; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger'; disabled?: boolean;
}) {
  const theme = useTheme();
  const primary = variant === 'primary';
  const color = primary ? theme.onAccent : variant === 'danger' ? theme.danger : theme.accent;
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, {
        backgroundColor: primary ? theme.accent : theme.glassSurface,
        borderColor: primary ? theme.accent : theme.glassBorder,
        opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
      }]}>
      {!primary && <GlassBackdrop />}
      {icon && <Icon name={icon} color={color} />}
      <Text style={[styles.buttonLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ label, icon, onPress, disabled }: {
  label: string; icon: IconName; onPress: () => void; disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled}
      style={({ pressed }) => [styles.iconButton, { backgroundColor: theme.glassSurface, borderColor: theme.glassBorder,
        opacity: disabled ? 0.5 : pressed ? 0.75 : 1 }]}>
      <GlassBackdrop />
      <Icon name={icon} color={theme.accent} />
    </Pressable>
  );
}

export function Choice({ label, active, onPress, disabled }: {
  label: string; active: boolean; onPress: () => void; disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active, disabled }}
      onPress={onPress} disabled={disabled} style={[styles.choice, {
        borderColor: active ? theme.accent : theme.glassBorder,
        backgroundColor: active ? theme.peach : theme.glassSurface,
      }]}>
      <GlassBackdrop />
      <Text style={[styles.choiceLabel, { color: active ? theme.peachText : theme.muted }]}>
        {active && <><Icon name="checkmark" size={15} color={theme.peachText} />{' '}</>}{label}
      </Text>
    </Pressable>
  );
}

export function Field({ icon, ...input }: TextInputProps & { icon?: IconName }) {
  const theme = useTheme();
  return (
    <View style={[styles.field, { backgroundColor: theme.glassSurface, borderColor: theme.glassBorder }]}>
      <GlassBackdrop />
      {icon && <Icon name={icon} color={theme.muted} />}
      <TextInput placeholderTextColor={theme.muted} selectionColor={theme.accent}
        {...input} style={[styles.input, input.multiline && styles.multi, { color: theme.text }, input.style]} />
    </View>
  );
}

export function Notice({ children, announce = true }: { children: ReactNode; announce?: boolean }) {
  const theme = useTheme();
  return <Text accessibilityLiveRegion={announce ? 'polite' : 'none'} style={[styles.notice, {
    backgroundColor: theme.sand, color: theme.sandText,
  }]}>{children}</Text>;
}

export function Choices({ children }: { children: ReactNode }) {
  return <View style={styles.choices}>{children}</View>;
}

const styles = StyleSheet.create({
  title: { fontSize: 38, fontWeight: '700', letterSpacing: -1.3 },
  section: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4 },
  body: { fontSize: 17 },
  button: { position: 'relative', overflow: 'hidden', minHeight: 54, justifyContent: 'center',
    alignItems: 'center', flexDirection: 'row', gap: 7, borderWidth: 1, borderRadius: 18,
    paddingHorizontal: 9, paddingVertical: 12 },
  buttonLabel: { fontSize: 17, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  iconButton: { position: 'relative', overflow: 'hidden', width: 48, height: 48, borderRadius: 24, borderWidth: 1,
    justifyContent: 'center', alignItems: 'center' },
  choices: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  choice: { position: 'relative', overflow: 'hidden', minHeight: 46, borderWidth: 1,
    borderRadius: 23, paddingHorizontal: 12, paddingVertical: 9, justifyContent: 'center' },
  choiceLabel: { fontSize: 15, fontWeight: '600' },
  field: { position: 'relative', overflow: 'hidden', minHeight: 56, borderWidth: 1, borderRadius: 17, flexDirection: 'row',
    alignItems: 'center', paddingHorizontal: 15, gap: 10 },
  input: { flex: 1, minWidth: 0, minHeight: 54, fontSize: 17, paddingVertical: 12 },
  multi: { minHeight: 104, textAlignVertical: 'top' },
  notice: { borderRadius: 15, padding: 14, fontSize: 16 },
});

export type VoiceControls = {
  active: boolean; enabled: boolean; heard: string; onPress: () => void;
  actionLabel?: string; setupLabel?: string; onSetup?: () => void;
  announceStatus?: boolean;
};

export function VoiceButton({ voice, label, disabled }: {
  voice: VoiceControls; label: string; disabled?: boolean;
}) {
  return (
    <>
      <Button label={voice.active ? (voice.actionLabel ?? 'Finish listening') : label} icon="mic-outline" variant="secondary"
        disabled={disabled || !voice.enabled} onPress={voice.onPress} />
      {voice.active && <Notice announce={voice.announceStatus}>{voice.heard || 'Listening…'}</Notice>}
      {voice.setupLabel && voice.onSetup && <Button label={voice.setupLabel} variant="secondary"
        disabled={disabled} onPress={voice.onSetup} />}
    </>
  );
}
