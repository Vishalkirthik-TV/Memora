import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as Speech from 'expo-speech';
import type { CareActivity } from '../../features/care';
import { Body, Button, Choice, Choices, Icon, Notice, Section, type IconName } from '../../ui/controls';
import { useTheme } from '../../ui/theme';
import { ActivityArt, Reveal } from './CareMotion';

type GameName = 'Look again' | 'Pick the category' | 'Put it in order';
type Round = { prompt: string; options: string[]; answer: string; preview?: string; art?: IconName };
const games: Record<GameName, Round[]> = {
  'Look again': [
    { preview: 'A travel bag by the door', art: 'briefcase-outline', prompt: 'What was by the door?', options: ['A shirt', 'A mug', 'A bag'], answer: 'A bag' },
    { preview: 'An apple on a blue plate', art: 'nutrition-outline', prompt: 'Which fruit was on the plate?', options: ['An orange', 'An apple', 'A banana'], answer: 'An apple' },
    { preview: 'A white mug beside a lamp', art: 'cafe-outline', prompt: 'What was beside the lamp?', options: ['A mug', 'A book', 'A clock'], answer: 'A mug' },
    { preview: 'A green umbrella by the stairs', art: 'umbrella-outline', prompt: 'What color was the umbrella?', options: ['Blue', 'Yellow', 'Green'], answer: 'Green' },
  ],
  'Pick the category': [
    { prompt: 'Which one is a fruit?', options: ['Pear', 'Spoon', 'Scarf'], answer: 'Pear' },
    { prompt: 'Which one would you wear?', options: ['Teapot', 'Gloves', 'Apple'], answer: 'Gloves' },
    { prompt: 'Which one is a tool?', options: ['Towel', 'Peach', 'Hammer'], answer: 'Hammer' },
    { prompt: 'Which one would you drink from?', options: ['Cup', 'Book', 'Shoe'], answer: 'Cup' },
  ],
  'Put it in order': [
    { prompt: 'You have put a letter in an envelope. What comes next?', options: ['Write the address', 'Open the letter', 'Read the reply'], answer: 'Write the address' },
    { prompt: 'You have poured water in a plant pot. What would you put away?', options: ['The plant', 'The watering can', 'The windowsill'], answer: 'The watering can' },
    { prompt: 'You have tied your walking shoes. What could you do next?', options: ['Hang up your coat', 'Wash your shoes', 'Step outside'], answer: 'Step outside' },
    { prompt: 'You have buttered your toast. What could you do next?', options: ['Eat the toast', 'Put the bread in the toaster', 'Buy a loaf'], answer: 'Eat the toast' },
  ],
};
const guidance = {
  'Quiet pause': ['Find a comfortable position.', 'Notice the sounds around you.', 'Let your breathing stay natural.', 'Take a moment before you move on.'],
  'Gentle movement': ['Settle into a comfortable seat.', 'If comfortable, open and close your hands slowly.', 'Let your hands rest in your lap.', 'Pause whenever you want.'],
} as const;

const gameArt: Record<GameName, IconName> = {
  'Look again': 'eye-outline', 'Pick the category': 'shapes-outline', 'Put it in order': 'layers-outline',
};
const answerIcons: Record<string, IconName> = {
  'A shirt': 'shirt-outline', 'A mug': 'cafe-outline', 'A bag': 'briefcase-outline',
  'An orange': 'ellipse-outline', 'An apple': 'nutrition-outline', 'A banana': 'leaf-outline',
  'A book': 'book-outline', 'A clock': 'time-outline', Pear: 'nutrition-outline',
  Spoon: 'restaurant-outline', Scarf: 'shirt-outline', Teapot: 'cafe-outline',
  Gloves: 'hand-left-outline', Apple: 'nutrition-outline', Towel: 'layers-outline',
  Peach: 'nutrition-outline', Hammer: 'hammer-outline', Cup: 'cafe-outline',
  Book: 'book-outline', Shoe: 'footsteps-outline',
};
const swatches: Record<string, string> = { Blue: '#4282C9', Yellow: '#E3B637', Green: '#3A8053' };

function read(text: string) {
  void Speech.stop().then(() => Speech.speak(text));
}

export function ActivityGame({ game, busy, onComplete }: {
  game: GameName; busy: boolean; onComplete: (name: CareActivity) => void;
}) {
  const theme = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const [roundIndex, setRoundIndex] = useState(0);
  const [roundCount, setRoundCount] = useState(2);
  const [preview, setPreview] = useState(true);
  const [answer, setAnswer] = useState('');
  const [started, setStarted] = useState(false);
  const round = games[game][roundIndex];
  const clue = preview && round.preview;
  const correct = answer === round.answer;
  const useTiles = game !== 'Put it in order' && width >= 350 && fontScale <= 1.25;

  function advance() {
    setRoundIndex(index => index + 1);
    setPreview(true);
    setAnswer('');
  }

  if (!started) return (
    <Reveal>
      <ActivityArt icon={gameArt[game]} tone="sage" />
      <Body>Try a few questions at your own pace.</Body>
      <Choices>
        <Choice label="2 questions" active={roundCount === 2} onPress={() => setRoundCount(2)} />
        <Choice label="4 questions" active={roundCount === 4} onPress={() => setRoundCount(4)} />
      </Choices>
      <Button label="Begin activity" onPress={() => setStarted(true)} />
    </Reveal>
  );

  return (
    <Reveal key={roundIndex + (clue ? '-clue' : '-question')}>
      <View style={styles.progress}>
        {Array.from({ length: roundCount }, (_, index) => (
          <View key={index} style={[styles.progressStep, {
            backgroundColor: index <= roundIndex ? theme.accent : theme.line,
          }]} />
        ))}
      </View>
      <Body>Round {roundIndex + 1} of {roundCount}</Body>
      {clue && round.art && <ActivityArt icon={round.art} tone="blue" />}
      <Section>{clue || round.prompt}</Section>
      {clue ? <Button label="Show the question" onPress={() => setPreview(false)} /> :
        <>
          <View style={[styles.options, useTiles && styles.tiles]}>
            {round.options.map(option => {
              const selected = answer === option;
              return (
                <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected }}
                  disabled={correct || busy} onPress={() => setAnswer(option)} style={({ pressed }) => [
                    styles.option, useTiles && styles.tile, {
                      backgroundColor: selected ? (correct ? theme.peach : theme.sand) : theme.surface,
                      borderColor: selected ? theme.accent : theme.line, opacity: pressed ? 0.76 : 1,
                    },
                  ]}>
                  {swatches[option] ? <View style={[styles.swatch, { backgroundColor: swatches[option] }]} /> :
                    answerIcons[option] && <Icon name={answerIcons[option]} size={useTiles ? 31 : 23} color={theme.accent} />}
                  <Text style={[styles.optionLabel, { color: theme.text }]}>{option}</Text>
                  {selected && correct && <Icon name="checkmark-circle" size={19} color={theme.accent} />}
                </Pressable>
              );
            })}
          </View>
          {answer && <Reveal key={answer}><Notice>{correct ? 'You found it!' : 'Take another look, or move on when you’re ready.'}</Notice></Reveal>}
          {round.preview && !correct && <Button label="Show the clue again" variant="secondary"
            onPress={() => { setAnswer(''); setPreview(true); }} />}
          <Button label={roundIndex + 1 === roundCount ? 'Finish activity' : correct ? 'Next question' : 'Skip to next question'} disabled={busy}
            onPress={roundIndex + 1 === roundCount ? () => onComplete(game) : advance} />
        </>}
      <Button label="Read aloud" variant="secondary" icon="volume-medium-outline" onPress={() => {
        read(clue || [round.prompt, ...round.options].join('. '));
      }} />
    </Reveal>
  );
}

export function GuidedActivity({ name, busy, onComplete }: {
  name: keyof typeof guidance; busy: boolean; onComplete: (name: CareActivity) => void;
}) {
  const theme = useTheme();
  const [duration, setDuration] = useState(60);
  const [remaining, setRemaining] = useState(60);
  const [until, setUntil] = useState<number>();
  const [begun, setBegun] = useState(false);
  useEffect(() => {
    const deadline = until;
    if (!deadline) return;
    const update = () => {
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(next);
      if (!next) setUntil(undefined);
    };
    const timer = setInterval(update, 250);
    const listener = AppState.addEventListener('change', state => {
      if (state !== 'active') { update(); setUntil(undefined); }
    });
    return () => { clearInterval(timer); listener.remove(); };
  }, [until]);

  const steps = guidance[name];
  const step = Math.min(steps.length - 1, Math.floor((duration - remaining) * steps.length / duration));
  return (
    <Reveal>
      {!begun && <Choices>{[60, 180].map(seconds => <Choice key={seconds}
        label={seconds === 60 ? '1 minute' : '3 minutes'} active={duration === seconds}
        onPress={() => { setDuration(seconds); setRemaining(seconds); }} />)}</Choices>}
      <View style={[styles.prompt, { backgroundColor: theme.peach }]}>
        <ActivityArt icon={name === 'Quiet pause' ? 'moon-outline' : 'body-outline'} tone="sage" active={Boolean(until)} />
        <Reveal key={remaining ? step : 'finished'}>
          <Section>{remaining ? steps[step] : 'Take your time before moving on.'}</Section>
        </Reveal>
        <Text accessibilityLabel={remaining + ' seconds remaining'} style={[styles.time, { color: theme.peachText }]}>
          {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
        </Text>
      </View>
      <Button label="Read instructions" variant="secondary" icon="volume-medium-outline"
        onPress={() => read(steps.join(' '))} />
      {remaining > 0 && <Button label={until ? 'Pause' : begun ? 'Resume' : 'Start'} disabled={busy}
        onPress={() => {
          if (until) {
            setRemaining(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
            setUntil(undefined);
          } else {
            setBegun(true);
            setUntil(Date.now() + remaining * 1000);
          }
        }} />}
      {begun && <Button label="Finish session" variant={remaining ? 'secondary' : 'primary'}
        disabled={busy} onPress={() => {
          setUntil(undefined);
          onComplete(name);
        }} />}
    </Reveal>
  );
}

const styles = StyleSheet.create({
  prompt: { borderRadius: 24, padding: 20, gap: 10 },
  time: { fontSize: 42, fontWeight: '700', fontVariant: ['tabular-nums'] },
  progress: { flexDirection: 'row', gap: 6 },
  progressStep: { flex: 1, height: 5, borderRadius: 3 },
  options: { gap: 8 },
  tiles: { flexDirection: 'row' },
  option: { minHeight: 58, borderRadius: 18, borderWidth: 1, padding: 12, gap: 8,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  tile: { flex: 1, minWidth: 0, minHeight: 106, paddingHorizontal: 6, flexDirection: 'column' },
  optionLabel: { fontSize: 17, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  swatch: { width: 27, height: 27, borderRadius: 14 },
});
