import { useState } from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Body, Button, Notice, Section } from '../../ui/controls';
import { useTheme } from '../../ui/theme';
import { Reveal } from './CareMotion';
import { PuzzleStage } from './PuzzleStage';

const contactSheet = require('../../../assets/care/photo-recall.png') as number;
const objects = ['Yellow rain boot', 'Red picnic basket', 'Green watering can', 'Blue beach ball'];
const levelSizes = [2, 3];

function shuffle() {
  const order = objects.map((_, index) => index);
  for (let index = order.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  return order;
}

export function PhotoRecall({ busy, onComplete }: { busy: boolean; onComplete: () => void }) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const size = Math.min(236, width - 76);
  const [level, setLevel] = useState(0);
  const [studyOrder, setStudyOrder] = useState(shuffle);
  const [reviewOrder, setReviewOrder] = useState(shuffle);
  const [studying, setStudying] = useState(true);
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState<boolean>();
  const study = studyOrder.slice(0, levelSizes[level]);
  const photo = studying ? study[step] : reviewOrder[step];
  const isFamiliar = study.includes(photo);
  const last = step === reviewOrder.length - 1;

  function nextStudy() {
    if (step + 1 === study.length) {
      setStep(0);
      setStudying(false);
    } else {
      setStep(previous => previous + 1);
    }
  }

  function nextReview() {
    if (last && level + 1 === levelSizes.length) {
      onComplete();
      return;
    }
    setAnswer(undefined);
    if (last) {
      setLevel(previous => previous + 1);
      setStudyOrder(shuffle());
      setReviewOrder(shuffle());
      setStudying(true);
      setStep(0);
    } else {
      setStep(previous => previous + 1);
    }
  }

  return <PuzzleStage level={level} total={levelSizes.length}
    title={studying ? 'Study the photos' : 'Did you study this photo?'}
    instruction={studying ? 'Look at each object for as long as you like.' : 'Decide whether this object was in the study cards for this level.'}>
    <Reveal key={level + '-' + Number(studying) + '-' + step}>
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
        <Body>{studying ? 'Study card ' + (step + 1) + ' of ' + study.length : 'Review card ' + (step + 1) + ' of ' + objects.length}</Body>
        <View style={[styles.crop, { width: size, height: size, backgroundColor: theme.blue }]}>
          <Image source={contactSheet} resizeMode="stretch" accessibilityLabel={objects[photo]} style={{
            position: 'absolute', width: size * 2, height: size * 2,
            left: -(photo % 2) * size, top: -Math.floor(photo / 2) * size,
          }} />
        </View>
        <Section>{objects[photo]}</Section>
      </View>
      {studying ? <Button label={step + 1 === study.length ? 'Start the recall round' : 'Next study card'}
        icon="arrow-forward" onPress={nextStudy} /> : answer === undefined ? <>
          <Button label="Yes, I saw it" onPress={() => setAnswer(true)} />
          <Button label="This one is new" variant="secondary" onPress={() => setAnswer(false)} />
        </> : <>
          <Notice>{answer === isFamiliar ? 'That’s right.' : isFamiliar ?
            'This one was in the study cards.' : 'This one is new in this round.'}</Notice>
          <Button label={last ? level + 1 === levelSizes.length ? 'Finish activity' : 'Next level' : 'Next photo'}
            icon="arrow-forward" disabled={busy} onPress={nextReview} />
        </>}
    </Reveal>
  </PuzzleStage>;
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, borderWidth: 1, padding: 12, gap: 9, alignItems: 'center' },
  crop: { borderRadius: 16, overflow: 'hidden' },
});
