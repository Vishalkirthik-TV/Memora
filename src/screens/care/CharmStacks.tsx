import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Body, Button, Choices, Notice } from '../../ui/controls';
import { useTheme } from '../../ui/theme';
import { Reveal } from './CareMotion';
import { PuzzleStage } from './PuzzleStage';

const capacity = 3;
const colors = ['#426D9E', '#8F556E', '#35765E', '#995C34'];
const shelves = ['Left', 'Middle', 'Right'];
export const stackLevels = [
  { initial: [[1], [2, 3], []], goal: [[1, 3], [2], []] },
  { initial: [[2, 1], [4, 3], []], goal: [[1, 2], [3, 4], []] },
  { initial: [[2, 4], [1, 3], []], goal: [[1, 2], [3, 4], []] },
];

export function moveCharm(stacks: number[][], from: number, to: number) {
  if (from === to || !stacks[from].length || stacks[to].length === capacity) return stacks;
  const charm = stacks[from][stacks[from].length - 1];
  return stacks.map((stack, index) => index === from ? stack.slice(0, -1) :
    index === to ? [...stack, charm] : stack);
}

function Charm({ value, small }: { value: number; small?: boolean }) {
  return (
    <View style={[styles.charm, small && styles.miniCharm, { backgroundColor: colors[value - 1] }]}>
      <Text style={[styles.number, small && styles.miniNumber]}>{value}</Text>
    </View>
  );
}

export function CharmStacks({ busy, onComplete }: { busy: boolean; onComplete: () => void }) {
  const theme = useTheme();
  const [level, setLevel] = useState(0);
  const [history, setHistory] = useState<number[][][]>([stackLevels[0].initial]);
  const [selected, setSelected] = useState<number>();
  const [hint, setHint] = useState('');
  const { goal, initial } = stackLevels[level];
  const board = history[history.length - 1];
  const complete = board.every((stack, index) => stack.join(',') === goal[index].join(','));

  function tap(index: number) {
    setHint('');
    if (selected === undefined) {
      if (board[index].length) setSelected(index);
    } else if (selected === index) {
      setSelected(undefined);
    } else {
      const moved = moveCharm(board, selected, index);
      if (moved === board) {
        setHint('That shelf is full. Try an open shelf.');
        return;
      }
      setHistory(previous => [...previous, moved]);
      setSelected(undefined);
    }
  }

  return <PuzzleStage level={level} total={stackLevels.length} title="Match the display"
    instruction="Tap a shelf to pick up its top charm. Tap another shelf to move it.">
    <View style={[styles.goal, { backgroundColor: theme.sand }]}>
      <Body>Target · {goal.map((stack, index) => shelves[index] + ' ' + (stack.join(', ') || 'empty')).join(' · ')}</Body>
      <View style={styles.row}>
        {goal.map((stack, index) => <View key={index}
          style={[styles.goalShelf, { borderColor: theme.sandText }]}>{[...stack].reverse().map(charm => (
            <Charm key={charm} value={charm} small />
          ))}</View>)}
      </View>
    </View>
    <View style={[styles.workbench, { backgroundColor: theme.sage }]}>
      {selected !== undefined && <Body>Charm {board[selected][board[selected].length - 1]} selected</Body>}
      <View style={styles.row}>
        {board.map((stack, index) => (
          <Pressable key={index} accessibilityRole="button"
            accessibilityLabel={shelves[index] + ' shelf, ' + (stack.length ? stack.join(', ') + ' from bottom' : 'empty')}
            accessibilityState={{ selected: selected === index }} disabled={complete || busy}
            onPress={() => tap(index)} style={[styles.shelf, {
              backgroundColor: theme.surface, borderColor: selected === index ? theme.accent : theme.line,
            }]}>
            {[...stack].reverse().map(charm => <Charm key={charm} value={charm} />)}
            <Text style={[styles.shelfLabel, { color: theme.text }]}>{shelves[index]}</Text>
          </Pressable>
        ))}
      </View>
      <Body>{history.length - 1} moves</Body>
    </View>
    {hint && <Notice>{hint}</Notice>}
    {complete ? <Reveal><Notice>The charms match the display.</Notice>
      <Button label={level + 1 === stackLevels.length ? 'Finish activity' : 'Next display'} icon="checkmark" disabled={busy} onPress={() => {
        if (level + 1 === stackLevels.length) onComplete();
        else { setHistory([stackLevels[level + 1].initial]); setLevel(current => current + 1); setSelected(undefined); }
      }} />
    </Reveal> : <Choices>
      <Button label="Undo move" icon="arrow-undo-outline" variant="secondary" disabled={history.length < 2}
        onPress={() => { setHistory(previous => previous.slice(0, -1)); setSelected(undefined); setHint(''); }} />
      <Button label="Reset display" icon="refresh-outline" variant="secondary"
        onPress={() => { setHistory([initial]); setSelected(undefined); setHint(''); }} />
    </Choices>}
  </PuzzleStage>;
}

const styles = StyleSheet.create({
  goal: { borderRadius: 19, padding: 12, gap: 8 },
  workbench: { borderRadius: 25, padding: 12, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  goalShelf: { width: 52, minHeight: 72, gap: 3, borderBottomWidth: 2, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 4 },
  shelf: { flex: 1, minWidth: 0, minHeight: 174, borderRadius: 14, borderWidth: 2, padding: 5, gap: 3,
    alignItems: 'center', justifyContent: 'flex-end' },
  shelfLabel: { fontSize: 14, fontWeight: '600', textAlign: 'center' },
  charm: { width: 42, height: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center',
    borderTopWidth: 3, borderTopColor: '#FFFFFF55' },
  miniCharm: { width: 25, height: 25, borderRadius: 7 },
  number: { fontSize: 21, fontWeight: '700', color: '#FFFFFF' },
  miniNumber: { fontSize: 14 },
});
