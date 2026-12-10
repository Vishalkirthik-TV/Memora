import { useState } from 'react';
import Icon from '../../components/Icon';

const cardButton = 'grid min-h-32 place-items-center gap-2 rounded-2xl border bg-[var(--surface)] p-4 text-base font-semibold text-[var(--ink)] transition hover:border-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-70';
const actionButton = 'inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-base font-semibold text-white transition hover:bg-[var(--accent-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]';

function shuffled<T extends string | number>(values: readonly T[]): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    const currentValue = result[index];
    const otherValue = result[other];
    if (currentValue !== undefined && otherValue !== undefined) {
      result[index] = otherValue;
      result[other] = currentValue;
    }
  }
  return result;
}

export function GardenPairs({ onComplete }: { onComplete: () => void }) {
  const [deck] = useState(() => shuffled(['Leaf', 'Flower', 'Leaf', 'Flower']));
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [notice, setNotice] = useState('');
  const allMatched = matched.length === deck.length;

  function reveal(index: number) {
    if (open.length === 2 || open.includes(index) || matched.includes(index)) return;
    const first = open[0];
    if (first !== undefined && deck[first] === deck[index]) {
      setMatched(previous => [...previous, first, index]);
      setOpen([]);
      setNotice('A pair found. Take your time with the rest.');
      return;
    }
    setOpen(previous => [...previous, index]);
    setNotice('');
  }

  return (
    <div className="grid gap-5">
      <p className="m-0 text-sm leading-7 text-[var(--ink-soft)]">{matched.length / 2} of 2 pairs found. Turn over two cards at a time.</p>
      <div className="grid grid-cols-2 gap-3">
        {deck.map((name, index) => {
          const visible = matched.includes(index) || open.includes(index);
          const isMatched = matched.includes(index);
          return (
            <button
              key={index}
              className={`${cardButton} ${isMatched ? 'border-[var(--green)] bg-[color:color-mix(in_srgb,var(--green)_12%,var(--surface))]' : 'border-[var(--line)]'}`}
              aria-label={`Card ${index + 1}${visible ? `, ${name}` : ', face down'}${isMatched ? ', matched' : ''}`}
              aria-pressed={visible}
              disabled={isMatched || open.length === 2}
              onClick={() => reveal(index)}
            >
              {visible ? (
                <>
                  <Icon name={name === 'Leaf' ? 'leaf' : 'flower'} size={34} className="text-[var(--accent)]" />
                  <span>{name}</span>
                </>
              ) : <Icon name="spark" size={30} className="text-[var(--accent)]" />}
            </button>
          );
        })}
      </div>
      <div className="min-h-12" aria-live="polite">
        {notice && <p className="m-0 rounded-lg bg-[var(--surface-tint)] px-4 py-3 text-sm leading-6 text-[var(--ink-soft)]">{notice}</p>}
        {open.length === 2 && deck[open[0] ?? -1] !== deck[open[1] ?? -1] && (
          <div className="grid gap-3">
            <p className="m-0 rounded-lg bg-[var(--surface-tint)] px-4 py-3 text-sm leading-6 text-[var(--ink-soft)]">These two are different. Turn them back over whenever you are ready.</p>
            <button className="min-h-14 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 text-base font-semibold text-[var(--ink)]" onClick={() => setOpen([])}>
              Turn cards back over
            </button>
          </div>
        )}
      </div>
      {allMatched && (
        <button className={actionButton} onClick={onComplete}>
          <Icon name="check" size={18} /> Finish activity
        </button>
      )}
    </div>
  );
}

const recallObjects = [
  { name: 'Yellow rain boot', image: '👢' },
  { name: 'Red picnic basket', image: '🧺' },
  { name: 'Green watering can', image: '🪴' },
  { name: 'Blue beach ball', image: '🏖️' },
];
const recallLevels = [2, 3];

function shuffledIndexes(): number[] {
  return shuffled([0, 1, 2, 3]);
}

export function PhotoRecall({ onComplete }: { onComplete: () => void }) {
  const [level, setLevel] = useState(0);
  const [studyOrder, setStudyOrder] = useState(shuffledIndexes);
  const [reviewOrder, setReviewOrder] = useState(shuffledIndexes);
  const [studying, setStudying] = useState(true);
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState<boolean>();
  const studyCount = recallLevels[level];
  if (studyCount === undefined) throw new Error(`Photo recall level ${level + 1} is unavailable.`);
  const study = studyOrder.slice(0, studyCount);
  const photoIndex = studying ? study[step] : reviewOrder[step];
  if (photoIndex === undefined) throw new Error('Photo recall card is unavailable for the current round.');
  const photo = recallObjects[photoIndex];
  if (!photo) throw new Error(`Photo recall object ${photoIndex + 1} is unavailable.`);
  const familiar = study.includes(photoIndex);
  const last = step === (studying ? studyCount : recallObjects.length) - 1;

  function nextStudyCard() {
    if (last) {
      setStep(0);
      setStudying(false);
    } else {
      setStep(index => index + 1);
    }
  }

  function nextReviewCard() {
    if (last && level + 1 === recallLevels.length) {
      onComplete();
      return;
    }
    setAnswer(undefined);
    if (last) {
      setLevel(index => index + 1);
      setStudyOrder(shuffledIndexes());
      setReviewOrder(shuffledIndexes());
      setStudying(true);
      setStep(0);
    } else {
      setStep(index => index + 1);
    }
  }

  return (
    <div className="grid justify-items-center gap-5 text-center">
      <div className="w-full rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
        <p className="mb-4 text-sm text-[var(--ink-faint)]">
          {studying ? `Study card ${step + 1} of ${studyCount}` : `Recall card ${step + 1} of ${recallObjects.length}`}
        </p>
        <div className="mx-auto grid min-h-40 w-full max-w-64 place-items-center rounded-2xl bg-[var(--surface-tint)] text-7xl" role="img" aria-label={photo.name}>
          {photo.image}
        </div>
        <h2 className="mb-0 mt-4 text-xl font-semibold text-[var(--ink)]">{photo.name}</h2>
      </div>
      {studying ? (
        <button className={`${actionButton} w-full`} onClick={nextStudyCard}>
          {last ? 'Start the recall round' : 'Next study card'} <Icon name="arrow" size={17} />
        </button>
      ) : answer === undefined ? (
        <div className="grid w-full gap-3 sm:grid-cols-2">
          <button className={`${actionButton} w-full`} onClick={() => setAnswer(true)}>Yes, I saw it</button>
          <button className="min-h-14 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 text-base font-semibold text-[var(--ink)]" onClick={() => setAnswer(false)}>
            This one is new
          </button>
        </div>
      ) : (
        <>
          <p className="m-0 w-full rounded-lg bg-[var(--surface-tint)] px-4 py-3 text-sm leading-6 text-[var(--ink-soft)]" aria-live="polite">
            {answer === familiar ? 'That’s right. Nice remembering.' : familiar ? 'This one was in the study cards.' : 'This one is new in this round.'}
          </p>
          <button className={`${actionButton} w-full`} onClick={nextReviewCard}>
            {last ? level + 1 === recallLevels.length ? 'Finish activity' : 'Next level' : 'Next photo'}
            <Icon name="arrow" size={17} />
          </button>
        </>
      )}
    </div>
  );
}

const lanternLevels = [
  { feature: 'emblem', instruction: 'Look at the emblem on each lantern.' },
  { feature: 'handle', instruction: 'Look at the shape of each lantern’s handle.' },
  { feature: 'glass', instruction: 'Look at the color of each lantern’s glass.' },
] as const;

export function LanternDetails({ onComplete }: { onComplete: () => void }) {
  const [level, setLevel] = useState(0);
  const [odd, setOdd] = useState(() => Math.floor(Math.random() * 4));
  const [answer, setAnswer] = useState<number>();
  const [showHint, setShowHint] = useState(false);
  const current = lanternLevels[level];
  if (!current) throw new Error(`Lantern round ${level + 1} is unavailable.`);
  const found = answer === odd;

  function nextLevel() {
    if (level + 1 === lanternLevels.length) {
      onComplete();
      return;
    }
    setLevel(index => index + 1);
    setOdd(Math.floor(Math.random() * 4));
    setAnswer(undefined);
    setShowHint(false);
  }

  return (
    <div className="grid gap-5">
      <p className="m-0 text-sm leading-7 text-[var(--ink-soft)]">Round {level + 1} of {lanternLevels.length}. Look closely, then tap the lantern that is a little different.</p>
      <div className="grid grid-cols-2 gap-3 rounded-2xl bg-[var(--surface-tint)] p-3">
        {Array.from({ length: 4 }, (_, index) => {
          const variant = index === odd;
          const emblem = current.feature === 'emblem' && variant ? '☾' : '✦';
          const squareHandle = current.feature === 'handle' && variant;
          const blueGlass = current.feature === 'glass' && variant;
          return (
            <button
              key={index}
              className={`grid min-h-32 place-items-center gap-2 rounded-xl border-2 bg-[var(--surface)] p-3 text-sm font-semibold text-[var(--ink)] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${answer === index && found ? 'border-[var(--green)]' : 'border-[var(--line)]'}`}
              aria-label={`Lantern ${index + 1}, ${emblem === '☾' ? 'moon' : 'star'} emblem, ${squareHandle ? 'square' : 'round'} handle, ${blueGlass ? 'blue' : 'green'} glass`}
              aria-pressed={answer === index}
              onClick={() => setAnswer(index)}
            >
              <span className={`mb-[-5px] h-5 w-7 border-[3px] border-b-0 border-[#7e5a38] ${squareHandle ? 'rounded-none' : 'rounded-t-lg'}`} />
              <span className={`grid h-12 w-12 place-items-center rounded-lg border-[3px] border-[#7e5a38] text-2xl text-[#254e3a] ${blueGlass ? 'bg-[#b2d5f1]' : 'bg-[#b4ddc2]'}`}>
                {emblem}
              </span>
              <span className="h-2 w-14 rounded-full bg-[#7e5a38]" />
              Lantern {index + 1}
            </button>
          );
        })}
      </div>
      {!found && (
        <button className="min-h-14 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 text-base font-semibold text-[var(--ink)]" onClick={() => setShowHint(true)}>
          <Icon name="eye" size={17} className="mr-2 inline text-[var(--accent)]" /> Show a hint
        </button>
      )}
      {showHint && !found && <p className="m-0 rounded-lg bg-[var(--surface-tint)] px-4 py-3 text-sm leading-6 text-[var(--ink-soft)]" aria-live="polite">{current.instruction}</p>}
      {answer !== undefined && !found && <p className="m-0 text-sm text-[var(--ink-soft)]" aria-live="polite">Take another look. There is no time limit.</p>}
      {found && (
        <div className="grid gap-3">
          <p className="m-0 rounded-lg bg-[color:color-mix(in_srgb,var(--green)_12%,var(--surface))] px-4 py-3 text-sm leading-6 text-[var(--green)]" aria-live="polite">You spotted the different lantern.</p>
          <button className={actionButton} onClick={nextLevel}>
            <Icon name="check" size={18} /> {level + 1 === lanternLevels.length ? 'Finish activity' : 'Next round'}
          </button>
        </div>
      )}
    </div>
  );
}

