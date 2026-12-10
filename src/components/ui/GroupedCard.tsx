import { Children, Fragment, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../../ui/theme';
import { TactileTopBevel, getTactileShadow } from './TactilePrimitives';

export interface GroupedCardProps {
  header?: string;
  footer?: string;
  children: ReactNode;
  /** Automatically insert indented hairline dividers between direct children. */
  divided?: boolean;
  dividerInset?: number;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

export function GroupedCard({
  header,
  footer,
  children,
  divided = false,
  dividerInset = 16,
  style,
  contentStyle,
}: GroupedCardProps) {
  const theme = useTheme();
  const items = Children.toArray(children).filter(Boolean);

  return (
    <View style={[styles.section, style]}>
      {header ? (
        <Text
          accessibilityRole="header"
          style={[styles.header, { color: theme.muted }]}
        >
          {header}
        </Text>
      ) : null}

      <View
        style={[
          styles.cardShadow,
          {
            backgroundColor: theme.surface,
            ...getTactileShadow(
              theme.shadowColor,
              theme.dark ? 0.24 : 0.08,
              theme.dark ? 2 : 3,
            ),
          },
        ]}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.surface,
              borderColor: theme.cardBorder,
            },
            contentStyle,
          ]}
        >
          <TactileTopBevel color={theme.specular} borderRadius={16} />
          {divided
            ? items.map((child, index) => (
                <Fragment key={index}>
                  {index > 0 && (
                    <View
                      style={[
                        styles.divider,
                        {
                          marginLeft: dividerInset,
                          backgroundColor: theme.line,
                        },
                      ]}
                    />
                  )}
                  {child}
                </Fragment>
              ))
            : children}
        </View>
      </View>

      {footer ? (
        <Text style={[styles.footer, { color: theme.muted }]}>{footer}</Text>
      ) : null}
    </View>
  );
}

export interface SettingsRowProps {
  title: string;
  subtitle?: string;
  value?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  showChevron?: boolean;
  switchValue?: boolean;
  onSwitchChange?: (value: boolean) => void;
  disabled?: boolean;
  destructive?: boolean;
  showDivider?: boolean;
  dividerInset?: number;
  accessibilityLabel?: string;
}

function PureChevron({ color }: { color: string }) {
  return (
    <View
      accessible={false}
      style={[
        styles.chevron,
        {
          borderTopColor: color,
          borderRightColor: color,
        },
      ]}
    />
  );
}

export function SettingsRow({
  title,
  subtitle,
  value,
  leading,
  trailing,
  onPress,
  showChevron,
  switchValue,
  onSwitchChange,
  disabled = false,
  destructive = false,
  showDivider = false,
  dividerInset,
  accessibilityLabel,
}: SettingsRowProps) {
  const theme = useTheme();
  const hasSwitch = typeof onSwitchChange === 'function';
  const shouldShowChevron =
    showChevron !== undefined ? showChevron : Boolean(onPress) && !hasSwitch && !trailing;
  const inset = dividerInset ?? (leading ? 58 : 16);

  const rowContent = (
    <>
      {showDivider && (
        <View
          style={[
            styles.divider,
            { marginLeft: inset, backgroundColor: theme.line },
          ]}
        />
      )}
      <View style={styles.rowInner}>
        {leading ? <View style={styles.leading}>{leading}</View> : null}

        <View style={styles.copy}>
          <Text
            style={[
              styles.title,
              {
                color: destructive ? theme.danger : theme.text,
                opacity: disabled ? 0.5 : 1,
              },
            ]}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: theme.muted }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        <View style={styles.trailing}>
          {value ? (
            <Text style={[styles.value, { color: theme.muted }]}>{value}</Text>
          ) : null}
          {trailing}
          {hasSwitch ? (
            <Switch
              value={Boolean(switchValue)}
              onValueChange={onSwitchChange}
              disabled={disabled}
              trackColor={{
                false: theme.switchOffTrack,
                true: theme.primaryOrange,
              }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={theme.switchOffTrack}
              accessibilityLabel={accessibilityLabel ?? title}
            />
          ) : null}
          {shouldShowChevron ? <PureChevron color={theme.muted} /> : null}
        </View>
      </View>
    </>
  );

  if (onPress && !hasSwitch) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          pressed && { backgroundColor: theme.pressOverlay },
        ]}
      >
        {rowContent}
      </Pressable>
    );
  }

  return (
    <View
      accessible={!hasSwitch}
      accessibilityLabel={accessibilityLabel}
      style={styles.staticRow}
    >
      {rowContent}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 6,
  },
  header: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    paddingHorizontal: 14,
  },
  footer: {
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: 14,
  },
  cardShadow: {
    borderRadius: 16,
  },
  card: {
    position: 'relative',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  staticRow: {
    position: 'relative',
  },
  rowInner: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 11,
    gap: 12,
  },
  leading: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  value: {
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.2,
  },
  chevron: {
    width: 8,
    height: 8,
    borderTopWidth: 2,
    borderRightWidth: 2,
    transform: [{ rotate: '45deg' }],
    opacity: 0.7,
    marginRight: 2,
  },
});
