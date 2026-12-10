import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GlassBackdrop, Icon, type IconName } from './controls';
import { useTheme } from './theme';

const tabs = [
  { name: 'Today', icon: 'today-outline', selected: 'today' },
  { name: 'Find', icon: 'search-outline', selected: 'search' },
  { name: 'People', icon: 'people-outline', selected: 'people' },
  { name: 'Care', icon: 'heart-outline', selected: 'heart' },
] as const satisfies readonly { name: string; icon: IconName; selected: IconName }[];

export type Tab = typeof tabs[number]['name'];

export function TabBar({ tab, onSelect, disabled }: {
  tab: Tab; onSelect: (tab: Tab) => void; disabled: boolean;
}) {
  const theme = useTheme();
  return (
    <View accessibilityRole="tablist" style={[styles.bar, {
      backgroundColor: theme.glassSurface, borderColor: theme.glassBorder,
    }]}>
      <GlassBackdrop />
      {tabs.map(item => {
        const active = tab === item.name;
        const color = active ? theme.accent : theme.muted;
        return (
          <Pressable key={item.name} accessibilityRole="tab" accessibilityState={{ selected: active, disabled }}
            disabled={disabled} onPress={() => onSelect(item.name)}
            style={({ pressed }) => [styles.tab, { opacity: pressed ? 0.65 : 1 }]}>
            <View style={[styles.icon, active && { backgroundColor: theme.peach }]}>
              <Icon name={active ? item.selected : item.icon} size={22} color={color} />
            </View>
            <Text style={[styles.label, { color }, active && styles.selected]}>{item.name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'relative', overflow: 'hidden', marginHorizontal: 18, marginBottom: 5,
    marginTop: 4, padding: 5, flexDirection: 'row', borderRadius: 25, borderWidth: 1, gap: 2 },
  tab: { flex: 1, minHeight: 58, paddingVertical: 5, alignItems: 'center', justifyContent: 'center', gap: 3 },
  icon: { width: 48, height: 29, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 13, fontWeight: '500' },
  selected: { fontWeight: '700' },
});
