import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Body, Button, Choice, Choices, Icon, Notice, Section, type IconName } from '../../ui/controls';
import { useTheme } from '../../ui/theme';
import { Reveal } from './CareMotion';

const baskets = ['Food', 'Drinks', 'Utensils'] as const;
type Basket = typeof baskets[number];
const basketIcons: Record<Basket, IconName> = { Food: 'nutrition-outline', Drinks: 'water-outline', Utensils: 'restaurant-outline' };
const items = [
  { name: 'Apple', icon: 'nutrition-outline', basket: 'Food' },
  { name: 'Water', icon: 'water-outline', basket: 'Drinks' },
  { name: 'Spoon', icon: 'restaurant-outline', basket: 'Utensils' },
  { name: 'Tea', icon: 'cafe-outline', basket: 'Drinks' },
  { name: 'Bread', icon: 'fast-food-outline', basket: 'Food' },
  { name: 'Fork', icon: 'restaurant-outline', basket: 'Utensils' },
] as const satisfies readonly { name: string; icon: IconName; basket: Basket }[];

export function PicnicPack({ busy, onComplete }: { busy: boolean; onComplete: () => void }) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const [larger, setLarger] = useState(false);
  const [started, setStarted] = useState(false);
  const [packed, setPacked] = useState<string[]>([]);
  const [selected, setSelected] = useState<typeof items[number]>();
  const [feedback, setFeedback] = useState('');
  const tray = items.slice(0, larger ? 6 : 3);
  const finished = packed.length === tray.length;

  if (!started) {
    return (
      <Reveal>
        <Section>Pack a picnic</Section>
        <Body>Pick something from the table, then tap the basket it belongs in.</Body>
        <Choices>
          <Choice label="3 items" active={!larger} onPress={() => setLarger(false)} />
          <Choice label="6 items" active={larger} onPress={() => setLarger(true)} />
        </Choices>
        <Button label="Set the table" icon="basket-outline" onPress={() => setStarted(true)} />
      </Reveal>
    );
  }

  return (
    <View style={styles.stack}>
      <Section>{finished ? 'The picnic is ready!' : selected ? 'Where does ' + selected.name.toLowerCase() + ' go?' : 'Pick an item from the table'}</Section>
      <Body>{packed.length} of {tray.length} packed</Body>
      <View style={[styles.table, { backgroundColor: theme.sand }]}>
        {tray.filter(item => !packed.includes(item.name)).map(item => (
          <Pressable key={item.name} accessibilityRole="button" accessibilityState={{ selected: selected === item }}
            onPress={() => { setSelected(item); setFeedback(''); }} disabled={busy}
            style={({ pressed }) => [styles.piece, fontScale > 1.3 && styles.single, {
              backgroundColor: theme.surface, borderColor: selected === item ? theme.accent : theme.line,
              opacity: pressed ? 0.75 : 1,
            }]}>
            <Icon name={item.icon} size={28} color={theme.accent} />
            <Text style={[styles.label, { color: theme.text }]}>{item.name}</Text>
            {selected === item && <Icon name="checkmark-circle" size={18} color={theme.accent} />}
          </Pressable>
        ))}
        {finished && <Reveal><Icon name="checkmark-circle" size={48} color={theme.accent} /></Reveal>}
      </View>
      <View style={styles.baskets}>
        {baskets.map(basket => {
          const names = tray.filter(item => item.basket === basket && packed.includes(item.name));
          return (
            <Pressable key={basket} accessibilityRole="button" accessibilityLabel={basket + ' basket, ' + names.length + ' packed'}
              disabled={!selected || busy} style={({ pressed }) => [styles.basket, {
                backgroundColor: theme.sage, borderColor: theme.line, opacity: pressed ? 0.75 : 1,
              }]} onPress={() => {
                if (!selected) return;
                if (selected.basket === basket) {
                  setPacked(previous => previous.includes(selected.name) ? previous : [...previous, selected.name]);
                  setSelected(undefined);
                  setFeedback(selected.name + ' packed.');
                } else {
                  setFeedback('Try a different basket for ' + selected.name.toLowerCase() + '.');
                }
              }}>
              <Icon name={basketIcons[basket]} color={theme.sageText} size={27} />
              <View style={styles.basketLabel}>
                <Text style={[styles.label, { color: theme.sageText }]}>{basket}</Text>
                {names.length > 0 && <Body>{names.map(item => item.name).join(', ')}</Body>}
              </View>
              <Text style={[styles.label, { color: theme.sageText }]}>{names.length}</Text>
            </Pressable>
          );
        })}
      </View>
      {feedback && <Reveal key={feedback}><Notice>{feedback}</Notice></Reveal>}
      {finished && <Button label="Finish activity" icon="checkmark" onPress={onComplete} disabled={busy} />}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 13 },
  table: { minHeight: 90, padding: 11, borderRadius: 24, flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'space-evenly', alignItems: 'center', gap: 8 },
  piece: { minHeight: 67, minWidth: '29%', flexGrow: 1, maxWidth: '48%', borderWidth: 2, borderRadius: 16,
    padding: 8, gap: 5, alignItems: 'center', justifyContent: 'center' },
  single: { minWidth: '96%', maxWidth: '100%' },
  label: { fontSize: 17, textAlign: 'center', fontWeight: '700' },
  baskets: { gap: 8 },
  basket: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 59, padding: 12, borderRadius: 18, borderWidth: 1 },
  basketLabel: { flex: 1, alignItems: 'flex-start' },
});
