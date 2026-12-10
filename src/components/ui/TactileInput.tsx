import { useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type NativeSyntheticEvent,
  type StyleProp,
  type TargetedEvent,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../../ui/theme';

export interface TactileInputProps extends TextInputProps {
  label?: string;
  helperText?: string;
  error?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  clearable?: boolean;
  onClear?: () => void;
  pill?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

function PureClearIcon({ color }: { color: string }) {
  return (
    <View accessible={false} style={styles.clearGlyph}>
      <View style={[styles.clearBar, { backgroundColor: color, transform: [{ rotate: '45deg' }] }]} />
      <View style={[styles.clearBar, { backgroundColor: color, transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}

function PureSearchIcon({ color }: { color: string }) {
  return (
    <View accessible={false} style={styles.searchIcon}>
      <View style={[styles.searchLens, { borderColor: color }]} />
      <View style={[styles.searchHandle, { backgroundColor: color }]} />
    </View>
  );
}

export function TactileInput({
  label,
  helperText,
  error,
  leading,
  trailing,
  clearable = true,
  onClear,
  pill = false,
  containerStyle,
  style,
  value,
  editable = true,
  multiline = false,
  onFocus,
  onBlur,
  onChangeText,
  ...rest
}: TactileInputProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);

  const hasText = typeof value === 'string' && value.length > 0;
  const showClear = clearable && editable && hasText && (Boolean(onClear) || Boolean(onChangeText));
  const radius = pill ? 999 : 12;
  const ringRadius = pill ? 999 : 15;

  const handleFocus = (e: NativeSyntheticEvent<TargetedEvent>) => {
    setFocused(true);
    onFocus?.(e);
  };

  const handleBlur = (e: NativeSyntheticEvent<TargetedEvent>) => {
    setFocused(false);
    onBlur?.(e);
  };

  const handleClear = () => {
    if (onClear) onClear();
    else onChangeText?.('');
  };

  const borderColor = error
    ? theme.danger
    : focused
      ? theme.primaryOrange
      : theme.controlBorder;

  const ringColor = error
    ? theme.dark
      ? 'rgba(255, 173, 167, 0.22)'
      : 'rgba(180, 35, 24, 0.16)'
    : focused
      ? theme.focusRing
      : 'transparent';

  return (
    <View style={[styles.wrapper, containerStyle]}>
      {label ? (
        <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      ) : null}

      <View
        style={[
          styles.focusRing,
          {
            borderRadius: ringRadius,
            backgroundColor: ringColor,
          },
        ]}
      >
        <View
          style={[
            styles.field,
            multiline && styles.fieldMultiline,
            {
              borderRadius: radius,
              backgroundColor: theme.recessed,
              borderColor,
              opacity: editable ? 1 : 0.6,
            },
          ]}
        >
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.innerBevel,
              {
                borderRadius: radius,
                borderTopColor: theme.dark
                  ? 'rgba(0, 0, 0, 0.35)'
                  : 'rgba(0, 0, 0, 0.06)',
                borderBottomColor: theme.specular,
              },
            ]}
          />

          {leading ? <View style={styles.slot}>{leading}</View> : null}

          <TextInput
            value={value}
            editable={editable}
            multiline={multiline}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onChangeText={onChangeText}
            placeholderTextColor={theme.muted}
            selectionColor={theme.primaryOrange}
            {...rest}
            style={[
              styles.input,
              multiline && styles.inputMultiline,
              { color: theme.text },
              style,
            ]}
          />

          {showClear ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear text"
              hitSlop={8}
              onPress={handleClear}
              style={({ pressed }) => [
                styles.clearButton,
                {
                  backgroundColor: theme.dark
                    ? 'rgba(255, 255, 255, 0.18)'
                    : 'rgba(0, 0, 0, 0.16)',
                  opacity: pressed ? 0.65 : 1,
                },
              ]}
            >
              <PureClearIcon color={theme.dark ? '#1C1C1E' : '#FFFFFF'} />
            </Pressable>
          ) : null}

          {trailing ? <View style={styles.slot}>{trailing}</View> : null}
        </View>
      </View>

      {error ? (
        <Text style={[styles.helper, { color: theme.danger }]}>{error}</Text>
      ) : helperText ? (
        <Text style={[styles.helper, { color: theme.muted }]}>{helperText}</Text>
      ) : null}
    </View>
  );
}

export interface SearchFieldProps extends Omit<TactileInputProps, 'multiline'> {
  leading?: ReactNode;
}

export function SearchField({
  leading,
  placeholder = 'Search',
  returnKeyType = 'search',
  clearable = true,
  accessibilityLabel = 'Search',
  ...props
}: SearchFieldProps) {
  const theme = useTheme();
  return (
    <TactileInput
      accessibilityLabel={accessibilityLabel}
      placeholder={placeholder}
      returnKeyType={returnKeyType}
      clearable={clearable}
      autoCapitalize="none"
      autoCorrect={false}
      leading={leading ?? <PureSearchIcon color={theme.muted} />}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  focusRing: {
    padding: 2,
  },
  field: {
    position: 'relative',
    overflow: 'hidden',
    minHeight: 46,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    gap: 10,
  },
  fieldMultiline: {
    minHeight: 104,
    alignItems: 'flex-start',
    paddingTop: 4,
  },
  innerBevel: {
    borderTopWidth: 1,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  slot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    fontSize: 16,
    letterSpacing: -0.2,
    paddingVertical: 10,
  },
  inputMultiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  clearButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearGlyph: {
    width: 10,
    height: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBar: {
    position: 'absolute',
    width: 10,
    height: 1.6,
    borderRadius: 1,
  },
  searchIcon: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchLens: {
    position: 'absolute',
    top: 1,
    left: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.8,
  },
  searchHandle: {
    position: 'absolute',
    bottom: 2,
    right: 1,
    width: 6,
    height: 2,
    borderRadius: 1,
    transform: [{ rotate: '45deg' }],
  },
  helper: {
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: 2,
  },
});
