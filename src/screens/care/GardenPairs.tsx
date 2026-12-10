import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Body, Button, Icon, Notice, type IconName } from '../../ui/controls';
import { useTheme } from '../../ui/theme';
import { Reveal } from './CareMotion';

const faces = {
  Leaf: { icon: 'leaf', tone: 'sage', ink: 'sageText' },
  Flower: { icon: 'flower', tone: 'lilac', ink: 'lilacText' },
} as const satisfies Record<string, { icon: IconName; tone: 'sage' | 'lilac'; ink: 'sageText' | 'lilacText' }>;
type Face = keyof typeof faces;

function newDeck() {
  const deck: Face[] = ['Leaf', 'Flower', 'Leaf', 'Flower'];
  for (let index = deck.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [deck[index], deck[other]] = [deck[other], deck[index]];
  }
  return deck;
}

export function GardenPairs({ busy, onComplete }: { busy: boolean; onComplete: () => void }) {
  const theme = useTheme();
  const [deck] = useState(newDeck);
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const allMatched = matched.length === deck.length;
  const retry = open.length === 2;

  function reveal(index: number) {
    if (retry || open.includes(index) || matched.includes(index)) return;
    if (open.length === 1 && deck[open[0]] === deck[index]) {
      setMatched(previous => [...previous, open[0], index]);
      setOpen([]);
      return;
    }
    setOpen(previous => [...previous, index]);
  }

  return (
    <Reveal>
      <Body>Turn over two cards to find a pair. {matched.length / 2} of 2 pairs found.</Body>
      <View style={styles.grid}>
        {deck.map((name, index) => {
          const face = faces[name];
          const solved = matched.includes(index);
          const visible = solved || open.includes(index);
          const disabled = busy || retry || visible;
          return (
            <Pressable key={index} accessibilityRole="button" accessibilityState={{ disabled, selected: visible }}
              accessibilityLabel={'Card ' + (index + 1) + (visible ? ', ' + name : ', face down') + (solved ? ', matched' : '')}
              disabled={disabled} onPress={() => reveal(index)} style={({ pressed }) => [
                styles.card, { backgroundColor: visible ? theme[face.tone] : theme.surface,
                  borderColor: solved ? theme.accent : theme.line, opacity: pressed ? 0.74 : 1 },
              ]}>
              {visible ? (
                <Reveal>
                  <Icon name={face.icon} size={42} color={theme[face.ink]} />
                  <Text style={[styles.face, { color: theme[face.ink] }]}>{name}</Text>
                </Reveal>
              ) : <Icon name="sparkles-outline" size={34} color={theme.accent} />}
              {solved && <View style={styles.check}><Icon name="checkmark-circle" size={21} color={theme.accent} /></View>}
            </Pressable>
          );
        })}
      </View>
      {retry && (
        <>
          <Notice>These two are different. Turn them back over when you’re ready.</Notice>
          <Button label="Turn cards back over" onPress={() => setOpen([])} />
        </>
      )}
      {allMatched && (
        <Reveal>
          <Notice>You found both garden pairs!</Notice>
          <Button label="Finish activity" icon="checkmark" disabled={busy} onPress={onComplete} />
        </Reveal>
      )}
    </Reveal>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  card: { width: '48%', minHeight: 126, padding: 14, borderRadius: 22, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center' },
  face: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  check: { position: 'absolute', right: 11, top: 11 },
});
