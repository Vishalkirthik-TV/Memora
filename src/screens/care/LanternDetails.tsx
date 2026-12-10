import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Body, Button, Icon, Notice, type IconName } from '../../ui/controls';
import { useTheme } from '../../ui/theme';
import { Reveal } from './CareMotion';
import { PuzzleStage } from './PuzzleStage';

const levels = [
  { feature: 'emblem', instruction: 'Look at the emblem on each lantern.' },
  { feature: 'side', instruction: 'Look at the shape of each lantern’s handle.' },
  { feature: 'shade', instruction: 'Look at the glass on each lantern.' },
] as const;

function Lantern({ emblem, square, blue }: { emblem: IconName; square: boolean; blue: boolean }) {
  return (
    <View style={styles.lantern}>
      <View style={[styles.handle, { borderRadius: square ? 2 : 11 }]} />
      <View style={[styles.glass, { backgroundColor: blue ? '#B2D5F1' : '#B4DDC2' }]}>
        <Icon name={emblem} size={25} color={blue ? '#243F66' : '#254E3A'} />
      </View>
      <View style={styles.base} />
    </View>
  );
}

export function LanternDetails({ busy, onComplete }: { busy: boolean; onComplete: () => void }) {
  const theme = useTheme();
  const [level, setLevel] = useState(0);
  const [odd, setOdd] = useState(() => Math.floor(Math.random() * 4));
  const [answer, setAnswer] = useState<number>();
  const [showHint, setShowHint] = useState(false);
  const current = levels[level];
  const found = answer === odd;

  return <PuzzleStage level={level} total={levels.length} title="One lantern is different"
    instruction="Look closely at the four lanterns, then tap the one that’s different.">
    <View style={[styles.board, { backgroundColor: theme.blue }]}>
      {Array.from({ length: 4 }, (_, index) => {
        const variant = index === odd;
        const emblem = current.feature === 'emblem' && variant ? 'moon' : 'star';
        const square = current.feature === 'side' && variant;
        const blue = current.feature === 'shade' && variant;
        return <Pressable key={index} accessibilityRole="button"
          accessibilityLabel={'Lantern ' + (index + 1) + ', ' + emblem + ' emblem, ' +
            (square ? 'square' : 'round') + ' handle, ' + (blue ? 'blue' : 'green') + ' glass'}
          accessibilityState={{ selected: answer === index }}
          disabled={found || busy} onPress={() => setAnswer(index)}
          style={({ pressed }) => [styles.cell, { backgroundColor: answer === index && found ? theme.sage : theme.surface,
            borderColor: answer === index ? theme.accent : theme.line, opacity: pressed ? 0.76 : 1 }]}>
          <Lantern emblem={emblem} square={square} blue={blue} />
          {found && variant && <View style={styles.check}><Icon name="checkmark-circle" color={theme.accent} /></View>}
        </Pressable>;
      })}
    </View>
    {!found && <Button label="Show a hint" variant="secondary" icon="bulb-outline" onPress={() => setShowHint(true)} />}
    {showHint && !found && <Notice>{current.instruction}</Notice>}
    {answer !== undefined && !found && <Body>Take another look. There’s no time limit.</Body>}
    {found && <Reveal>
      <Notice>You spotted the different lantern.</Notice>
      <Button label={level + 1 === levels.length ? 'Finish activity' : 'Next round'} icon="checkmark"
        disabled={busy} onPress={() => {
          if (level + 1 === levels.length) onComplete();
          else {
            setLevel(previous => previous + 1);
            setOdd(Math.floor(Math.random() * 4));
            setAnswer(undefined);
            setShowHint(false);
          }
        }} />
    </Reveal>}
  </PuzzleStage>;
}

const styles = StyleSheet.create({
  board: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, borderRadius: 24, padding: 12 },
  cell: { width: '48.5%', minHeight: 119, padding: 10, borderWidth: 2, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  lantern: { alignItems: 'center' },
  handle: { width: 28, height: 19, borderWidth: 3, borderColor: '#7E5A38', marginBottom: -4 },
  glass: { width: 53, height: 55, borderWidth: 3, borderRadius: 12, borderColor: '#7E5A38', justifyContent: 'center', alignItems: 'center' },
  base: { width: 57, height: 8, borderRadius: 4, backgroundColor: '#7E5A38' },
  check: { position: 'absolute', top: 7, right: 7 },
});
