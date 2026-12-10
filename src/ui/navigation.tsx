import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { TactileTopBevel, getTactileShadow } from '../components/ui';
import { Icon, type IconName } from './controls';
import { useTheme } from './theme';

const tabs = [
  { name: 'Today', icon: 'today-outline', selected: 'today' },
  { name: 'Find', icon: 'search-outline', selected: 'search' },
  { name: 'People', icon: 'people-outline', selected: 'people' },
  { name: 'Care', icon: 'heart-outline', selected: 'heart' },
] as const satisfies readonly { name: string; icon: IconName; selected: IconName }[];

export type Tab = (typeof tabs)[number]['name'];

const BAR_PADDING = 5;

export function TabBar({
  tab,
  onSelect,
  disabled,
}: {
  tab: Tab;
  onSelect: (tab: Tab) => void;
  disabled: boolean;
}) {
  const theme = useTheme();
  const [barWidth, setBarWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;
  const initialized = useRef(false);

  const selectedIndex = Math.max(
    0,
    tabs.findIndex(item => item.name === tab),
  );
  const tabWidth =
    barWidth > BAR_PADDING * 2
      ? (barWidth - BAR_PADDING * 2) / tabs.length
      : 0;

  useEffect(() => {
    if (tabWidth <= 0) return;
    const target = selectedIndex * tabWidth;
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
  }, [selectedIndex, tabWidth, translateX]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (Math.abs(nextWidth - barWidth) > 0.5) {
      setBarWidth(nextWidth);
    }
  };

  return (
    <View
      style={[
        styles.barShadow,
        {
          backgroundColor: theme.surface,
          ...getTactileShadow(
            theme.shadowColor,
            theme.dark ? 0.28 : 0.14,
            theme.dark ? 2 : 4,
          ),
        },
      ]}
    >
      <View
        accessibilityRole="tablist"
        onLayout={handleLayout}
        style={[
          styles.bar,
          {
            backgroundColor: theme.surface,
            borderColor: theme.cardBorder,
          },
        ]}
      >
        <TactileTopBevel color={theme.specular} borderRadius={24} />

        {tabWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activeIndicator,
              {
                width: tabWidth,
                backgroundColor: theme.dark
                  ? 'rgba(255, 255, 255, 0.09)'
                  : 'rgba(199, 97, 50, 0.11)',
                borderColor: theme.dark
                  ? 'rgba(255, 255, 255, 0.09)'
                  : 'rgba(199, 97, 50, 0.14)',
                transform: [{ translateX }],
              },
            ]}
          >
            <TactileTopBevel
              color={
                theme.dark
                  ? 'rgba(255, 255, 255, 0.12)'
                  : 'rgba(255, 255, 255, 0.7)'
              }
              borderRadius={18}
            />
          </Animated.View>
        )}

        {tabs.map(item => {
          const active = tab === item.name;
          const color = active ? theme.accent : theme.muted;
          return (
            <Pressable
              key={item.name}
              accessibilityRole="tab"
              accessibilityState={{ selected: active, disabled }}
              disabled={disabled}
              onPress={() => onSelect(item.name)}
              style={({ pressed }) => [
                styles.tab,
                { opacity: pressed ? 0.72 : 1 },
              ]}
            >
              <Icon
                name={active ? item.selected : item.icon}
                size={22}
                color={color}
              />
              <Text
                style={[
                  styles.label,
                  { color },
                  active && styles.selected,
                ]}
              >
                {item.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  barShadow: {
    marginHorizontal: 16,
    marginBottom: 8,
    marginTop: 4,
    borderRadius: 23,
  },
  bar: {
    position: 'relative',
    overflow: 'hidden',
    padding: BAR_PADDING,
    flexDirection: 'row',
    borderRadius: 23,
    borderWidth: 1,
  },
  activeIndicator: {
    position: 'absolute',
    left: BAR_PADDING,
    top: BAR_PADDING,
    bottom: BAR_PADDING,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  tab: {
    flex: 1,
    minHeight: 50,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: -0.2,
  },
  selected: {
    fontWeight: '700',
  },
});
