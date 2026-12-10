import { useEffect, useState } from 'react';
import { Animated, AppState, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Body, Button, Choice, Choices, Icon, Section } from '../../ui/controls';
import { useTheme } from '../../ui/theme';
import { Reveal, useReduceMotion } from './CareMotion';

const targetSize = 72;
const height = 184;

export function FireflyGlade({ busy, onComplete }: { busy: boolean; onComplete: () => void }) {
  const theme = useTheme();
  const reduced = useReduceMotion();
  const [count, setCount] = useState(0);
  const [goal, setGoal] = useState(3);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [width, setWidth] = useState(0);
  const [travel] = useState(() => new Animated.Value(0));
  const done = count === goal;

  useEffect(() => {
    if (!started || done || reduced || paused) return;
    const glide = Animated.loop(Animated.sequence([
      Animated.timing(travel, { toValue: 1, duration: 5900, easing: Easing.inOut(Easing.sin),
        useNativeDriver: Platform.OS !== 'web', isInteraction: false }),
      Animated.timing(travel, { toValue: 0, duration: 5900, easing: Easing.inOut(Easing.sin),
        useNativeDriver: Platform.OS !== 'web', isInteraction: false }),
    ]));
    glide.start();
    return () => glide.stop();
  }, [count, done, paused, reduced, started, travel]);

  useEffect(() => {
    if (!started || done || reduced) return;
    const state = AppState.addEventListener('change', next => {
      if (next !== 'active') setPaused(true);
    });
    return () => state.remove();
  }, [done, reduced, started]);

  if (!started) {
    return (
      <Reveal>
        <Section>Find the fireflies</Section>
        <Body>Tap the glowing firefly as it drifts around the glade. Take as long as you like.</Body>
        <Choices>
          <Choice label="3 fireflies" active={goal === 3} onPress={() => setGoal(3)} />
          <Choice label="5 fireflies" active={goal === 5} onPress={() => setGoal(5)} />
        </Choices>
        <Button label="Enter the glade" icon="sparkles-outline" onPress={() => setStarted(true)} />
      </Reveal>
    );
  }

  const span = Math.max(0, width - targetSize - 24);
  const fromX = count % 2 ? span : 0;
  const toX = count % 2 ? 0 : span;
  const fromY = count % 2 ? 56 : 4;
  const toY = count % 2 ? 4 : 67;
  return (
    <View style={styles.stack}>
      <Section>{done ? 'The glade is glowing!' : 'Tap the glowing firefly'}</Section>
      <Body>{count} of {goal} fireflies found</Body>
      <View style={[styles.glade, { backgroundColor: theme.sage, borderColor: theme.line }]}
        onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        <View pointerEvents="none" style={[styles.hill, { backgroundColor: theme.blue }]} />
        <View pointerEvents="none" style={[styles.hillNear, { backgroundColor: theme.lilac }]} />
        <View pointerEvents="none" style={styles.plant}>
          <Icon name="leaf-outline" size={48} color={theme.sageText} />
        </View>
        <View pointerEvents="none" style={styles.moon}>
          <Icon name="moon-outline" size={32} color={theme.sageText} />
        </View>
        {done ? <Reveal><Icon name="sparkles" size={65} color={theme.accent} /></Reveal> :
          <Animated.View style={[styles.target, {
            transform: [
              { translateX: reduced ? fromX : travel.interpolate({ inputRange: [0, 1], outputRange: [fromX, toX] }) },
              { translateY: reduced ? fromY : travel.interpolate({ inputRange: [0, 1], outputRange: [fromY, toY] }) },
            ],
          }]}>
            <Pressable accessibilityRole="button" accessibilityLabel="Catch firefly" disabled={busy}
              onPress={() => setCount(current => Math.min(goal, current + 1))}
              style={({ pressed }) => [styles.glow, { backgroundColor: theme.sand, borderColor: theme.sandText,
                opacity: pressed ? 0.74 : 1 }]}>
              <Icon name="sparkles" size={35} color={theme.sandText} />
            </Pressable>
          </Animated.View>}
      </View>
      {done ? <Button label="Finish activity" icon="checkmark" disabled={busy} onPress={onComplete} /> :
        !reduced && <Button label={paused ? 'Resume movement' : 'Pause movement'} variant="secondary"
          icon={paused ? 'play-outline' : 'pause-outline'} onPress={() => setPaused(value => !value)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 13 },
  glade: { height, borderRadius: 24, borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  hill: { width: '118%', height: 100, borderRadius: 90, position: 'absolute', bottom: -54, left: -75 },
  hillNear: { width: '75%', height: 90, borderRadius: 90, position: 'absolute', bottom: -56, right: -20 },
  plant: { position: 'absolute', bottom: 12, left: 23, opacity: 0.43 },
  moon: { position: 'absolute', top: 15, right: 23, opacity: 0.4 },
  target: { position: 'absolute', top: 12, left: 11 },
  glow: { width: targetSize, height: targetSize, borderRadius: targetSize / 2, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center' },
});
