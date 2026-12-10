import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Body, Button, Choice, Choices, Icon, Notice, Section } from '../../ui/controls';
import { useTheme } from '../../ui/theme';
import { Reveal, useReduceMotion } from './CareMotion';

const plots = ['Tulip', 'Fern', 'Daisy', 'Lavender', 'Ivy', 'Poppy'];
const backgrounds = ['lilac', 'sage', 'sand', 'blue', 'sage', 'lilac'] as const;
const inks = ['lilacText', 'sageText', 'sandText', 'blueText', 'sageText', 'lilacText'] as const;
const icons = ['flower-outline', 'leaf-outline', 'sunny-outline', 'sparkles-outline', 'leaf', 'flower'] as const;

function makeTrail(length: number) {
  const remaining = plots.map((_, index) => index);
  return Array.from({ length }, () => remaining.splice(Math.floor(Math.random() * remaining.length), 1)[0]);
}

export function GardenTrail({ busy, onComplete }: { busy: boolean; onComplete: () => void }) {
  const theme = useTheme();
  const reduced = useReduceMotion();
  const [length, setLength] = useState(3);
  const [trail, setTrail] = useState<number[]>([]);
  const [phase, setPhase] = useState<'ready' | 'study' | 'walk'>('ready');
  const [step, setStep] = useState(0);
  const [highlight, setHighlight] = useState(0);
  const [retry, setRetry] = useState(false);
  const complete = phase === 'walk' && step === trail.length;

  useEffect(() => {
    if (reduced || phase !== 'study') return;
    const timer = setInterval(() => setHighlight(current => (current + 1) % trail.length), 1050);
    return () => clearInterval(timer);
  }, [phase, reduced, trail.length]);

  if (phase === 'ready') {
    return (
      <Reveal>
        <Section>Follow the garden lanterns</Section>
        <Body>Study the order in which they light up. Then tap the same plots in order.</Body>
        <Choices>
          <Choice label="3 lanterns" active={length === 3} onPress={() => setLength(3)} />
          <Choice label="4 lanterns" active={length === 4} onPress={() => setLength(4)} />
        </Choices>
        <Button label="Show the trail" icon="trail-sign-outline" onPress={() => {
          setTrail(makeTrail(length));
          setPhase('study');
        }} />
      </Reveal>
    );
  }

  const studying = phase === 'study';
  return (
    <View style={styles.stack}>
      <Section>{studying ? 'Study the lanterns' : complete ? 'You followed the trail!' : 'Light the next lantern'}</Section>
      <Body>{studying ? 'Use the numbers to learn the order.' : step + ' of ' + trail.length + ' lanterns lit'}</Body>
      <View style={[styles.board, { backgroundColor: theme.sage, borderColor: theme.line }]}>
        {plots.map((name, index) => {
          const position = trail.indexOf(index);
          const found = position >= 0 && position < step;
          const showing = studying && position >= 0;
          const glowing = showing && !reduced && position === highlight;
          const disabled = studying || found || complete || busy;
          const label = name + (showing ? ', lantern ' + (position + 1) : found ? ', lit' : '');
          return (
            <Pressable key={name} accessibilityRole="button" accessibilityLabel={label}
              accessibilityState={{ disabled, selected: found }} disabled={disabled} onPress={() => {
                if (trail[step] === index) {
                  setStep(current => current + 1);
                  setRetry(false);
                } else {
                  setRetry(true);
                }
              }} style={({ pressed }) => [styles.plot, {
                backgroundColor: glowing || found ? theme.accent : theme[backgrounds[index]],
                borderColor: glowing || found ? theme.accent : theme.line,
                opacity: pressed ? 0.78 : 1,
              }]}>
              <Icon name={found ? 'checkmark-circle-outline' : icons[index]} size={30}
                color={glowing || found ? theme.onAccent : theme[inks[index]]} />
              <Text style={[styles.plotName, { color: glowing || found ? theme.onAccent : theme.text }]}>{name}</Text>
              {showing && <Text style={[styles.position, { color: glowing ? theme.onAccent : theme.text }]}>{position + 1}</Text>}
            </Pressable>
          );
        })}
      </View>
      {retry && <Notice>Try another plot. You can look at the trail again anytime.</Notice>}
      {studying ? <Button label="I’m ready" icon="play-outline" onPress={() => setPhase('walk')} /> :
        complete ? <Reveal><Button label="Finish activity" icon="checkmark" onPress={onComplete} disabled={busy} /></Reveal> :
          <Button label="See the trail again" variant="secondary" icon="eye-outline" onPress={() => {
            setRetry(false);
            setHighlight(step);
            setPhase('study');
          }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  board: { borderRadius: 26, borderWidth: 1, padding: 10, flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'space-between', rowGap: 8 },
  plot: { width: '32%', minHeight: 100, padding: 6, borderRadius: 18, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', gap: 5 },
  plotName: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
  position: { fontSize: 19, fontWeight: '700' },
});
