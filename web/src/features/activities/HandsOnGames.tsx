import { useState } from 'react';
import Icon from '../../components/Icon';

const primaryButton = 'inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-base font-semibold text-white transition hover:bg-[var(--accent-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]';
const secondaryButton = 'inline-flex min-h-14 items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-base font-semibold text-[var(--ink)] transition hover:border-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50';

const plots = ['Tulip', 'Fern', 'Daisy', 'Lavender', 'Ivy', 'Poppy'];

function randomTrail(length: number) {
  const remaining = plots.map((_, index) => index);
  const trail: number[] = [];
  for (let index = 0; index < length; index++) {
    const [plot] = remaining.splice(Math.floor(Math.random() * remaining.length), 1);
    if (plot !== undefined) trail.push(plot);
  }
  return trail;
}

export function LanternTrail({ onComplete }: { onComplete: () => void }) {
  const [length, setLength] = useState(3);
  const [trail, setTrail] = useState<number[]>([]);
  const [phase, setPhase] = useState<'ready' | 'study' | 'walk'>('ready');
  const [step, setStep] = useState(0);
  const [retry, setRetry] = useState(false);
  const complete = phase === 'walk' && step === trail.length;

  if (phase === 'ready') {
    return (
      <div className="grid gap-5">
        <p className="m-0 text-sm leading-7 text-[var(--ink-soft)]">Study the order in which the lanterns light up, then tap those garden plots in the same order.</p>
        <div className="grid grid-cols-2 gap-3">
          {[3, 4].map(count => (
            <button key={count} className={`${secondaryButton} ${length === count ? 'border-[var(--accent)] bg-[var(--accent-pale)] text-[var(--accent)]' : ''}`} aria-pressed={length === count} onClick={() => setLength(count)}>
              {count} lanterns
            </button>
          ))}
        </div>
        <button className={primaryButton} onClick={() => { setTrail(randomTrail(length)); setStep(0); setPhase('study'); }}>
          <Icon name="spark" size={18} /> Show the trail
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <div>
        <h2 className="m-0 text-xl font-semibold text-[var(--ink)]">{phase === 'study' ? 'Study the lanterns' : complete ? 'You followed the trail!' : 'Light the next lantern'}</h2>
        <p className="mb-0 mt-2 text-sm leading-6 text-[var(--ink-soft)]">
          {phase === 'study' ? 'The numbers show the order. Take as long as you need.' : `${step} of ${trail.length} lanterns lit`}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[var(--surface-tint)] p-3">
        {plots.map((name, index) => {
          const position = trail.indexOf(index);
          const found = position >= 0 && position < step;
          const showing = phase === 'study' && position >= 0;
          const color = found || showing ? 'border-[var(--accent)] bg-[var(--accent-pale)] text-[var(--accent)]' : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]';
          return (
            <button
              key={name}
              className={`grid min-h-24 place-items-center gap-1 rounded-xl border-2 p-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-80 ${color}`}
              aria-label={`${name}${showing ? `, lantern ${position + 1}` : found ? ', lit' : ''}`}
              disabled={phase === 'study' || found || complete}
              onClick={() => {
                if (trail[step] === index) {
                  setStep(current => current + 1);
                  setRetry(false);
                } else {
                  setRetry(true);
                }
              }}
            >
              <Icon name={found ? 'check' : 'leaf'} size={22} />
              <span>{name}</span>
              {showing && <span className="text-lg">{position + 1}</span>}
            </button>
          );
        })}
      </div>
      {retry && <p className="m-0 rounded-lg bg-[var(--surface-tint)] px-4 py-3 text-sm leading-6 text-[var(--ink-soft)]" aria-live="polite">Try another plot. You can look at the trail again anytime.</p>}
      {phase === 'study' ? (
        <button className={primaryButton} onClick={() => { setRetry(false); setPhase('walk'); }}>
          I’m ready <Icon name="play" size={17} />
        </button>
      ) : complete ? (
        <button className={primaryButton} onClick={onComplete}><Icon name="check" size={18} /> Finish activity</button>
      ) : (
        <button className={secondaryButton} onClick={() => { setRetry(false); setPhase('study'); }}>
          <Icon name="eye" size={17} /> See the trail again
        </button>
      )}
    </div>
  );
}

const baskets = ['Food', 'Drinks', 'Utensils'] as const;
type Basket = typeof baskets[number];
const picnicItems: { name: string; icon: string; basket: Basket }[] = [
  { name: 'Apple', icon: '🍎', basket: 'Food' },
  { name: 'Water', icon: '💧', basket: 'Drinks' },
  { name: 'Spoon', icon: '🥄', basket: 'Utensils' },
  { name: 'Tea', icon: '☕', basket: 'Drinks' },
  { name: 'Bread', icon: '🍞', basket: 'Food' },
  { name: 'Fork', icon: '🍴', basket: 'Utensils' },
];

export function PicnicBaskets({ onComplete }: { onComplete: () => void }) {
  const [count, setCount] = useState(3);
  const [started, setStarted] = useState(false);
  const [packed, setPacked] = useState<string[]>([]);
  const [selected, setSelected] = useState<string>();
  const [feedback, setFeedback] = useState('');
  const items = picnicItems.slice(0, count);
  const chosen = items.find(item => item.name === selected);
  const finished = packed.length === items.length;

  if (!started) {
    return (
      <div className="grid gap-5">
        <p className="m-0 text-sm leading-7 text-[var(--ink-soft)]">Pick something from the table, then tap the basket where it belongs.</p>
        <div className="grid grid-cols-2 gap-3">
          {[3, 6].map(value => (
            <button key={value} className={`${secondaryButton} ${count === value ? 'border-[var(--accent)] bg-[var(--accent-pale)] text-[var(--accent)]' : ''}`} aria-pressed={count === value} onClick={() => setCount(value)}>
              {value} items
            </button>
          ))}
        </div>
        <button className={primaryButton} onClick={() => setStarted(true)}><Icon name="basket" size={18} /> Set the table</button>
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <div>
        <h2 className="m-0 text-xl font-semibold text-[var(--ink)]">{finished ? 'The picnic is ready!' : chosen ? `Where does ${chosen.name.toLowerCase()} go?` : 'Pick an item from the table'}</h2>
        <p className="mb-0 mt-2 text-sm text-[var(--ink-soft)]">{packed.length} of {items.length} packed</p>
      </div>
      <div className="flex min-h-28 flex-wrap items-center justify-center gap-3 rounded-2xl bg-[var(--surface-tint)] p-4">
        {items.filter(item => !packed.includes(item.name)).map(item => (
          <button
            key={item.name}
            className={`grid min-h-20 min-w-24 place-items-center gap-1 rounded-xl border-2 bg-[var(--surface)] px-3 py-2 text-base font-semibold text-[var(--ink)] ${selected === item.name ? 'border-[var(--accent)]' : 'border-[var(--line)]'}`}
            aria-pressed={selected === item.name}
            onClick={() => { setSelected(item.name); setFeedback(''); }}
          >
            <span className="text-3xl" aria-hidden="true">{item.icon}</span>
            {item.name}
          </button>
        ))}
        {finished && <span className="grid h-16 w-16 place-items-center rounded-full bg-[color:color-mix(in_srgb,var(--green)_15%,var(--surface))] text-[var(--green)]" aria-label="Picnic complete"><Icon name="check" size={34} /></span>}
      </div>
      <div className="grid gap-3">
        {baskets.map(basket => {
          const names = items.filter(item => item.basket === basket && packed.includes(item.name)).map(item => item.name);
          return (
            <button
              key={basket}
              className="flex min-h-16 items-center gap-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-left text-base font-semibold text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-60"
              aria-label={`${basket} basket${names.length ? `, packed: ${names.join(', ')}` : ''}`}
              disabled={!chosen}
              onClick={() => {
                if (!chosen) return;
                if (chosen.basket === basket) {
                  setPacked(previous => previous.includes(chosen.name) ? previous : [...previous, chosen.name]);
                  setSelected(undefined);
                  setFeedback(`${chosen.name} packed.`);
                } else {
                  setFeedback(`Try another basket for ${chosen.name.toLowerCase()}.`);
                }
              }}
            >
              <Icon name="basket" size={23} className="text-[var(--green)]" />
              <span className="flex-1">{basket}{names.length > 0 && <small className="ml-2 font-normal text-[var(--ink-soft)]">· {names.join(', ')}</small>}</span>
              <span className="text-sm text-[var(--ink-faint)]">{names.length}</span>
            </button>
          );
        })}
      </div>
      {feedback && <p className="m-0 rounded-lg bg-[var(--surface-tint)] px-4 py-3 text-sm leading-6 text-[var(--ink-soft)]" aria-live="polite">{feedback}</p>}
      {finished && <button className={primaryButton} onClick={onComplete}><Icon name="check" size={18} /> Finish activity</button>}
    </div>
  );
}

const fireflyPositions = [
  { left: '14%', top: '28%' }, { left: '48%', top: '67%' }, { left: '84%', top: '31%' },
  { left: '26%', top: '72%' }, { left: '72%', top: '70%' },
];

export function FireflyGlade({ onComplete }: { onComplete: () => void }) {
  const [goal, setGoal] = useState(3);
  const [count, setCount] = useState(0);
  const [started, setStarted] = useState(false);
  const done = count === goal;
  const position = fireflyPositions[count % fireflyPositions.length];

  if (!started) {
    return (
      <div className="grid gap-5">
        <p className="m-0 text-sm leading-7 text-[var(--ink-soft)]">Tap each glowing firefly as it appears in the glade. There is no hurry.</p>
        <div className="grid grid-cols-2 gap-3">
          {[3, 5].map(value => (
            <button key={value} className={`${secondaryButton} ${goal === value ? 'border-[var(--accent)] bg-[var(--accent-pale)] text-[var(--accent)]' : ''}`} aria-pressed={goal === value} onClick={() => setGoal(value)}>
              {value} fireflies
            </button>
          ))}
        </div>
        <button className={primaryButton} onClick={() => setStarted(true)}><Icon name="spark" size={18} /> Enter the glade</button>
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <div>
        <h2 className="m-0 text-xl font-semibold text-[var(--ink)]">{done ? 'The glade is glowing!' : 'Tap the glowing firefly'}</h2>
        <p className="mb-0 mt-2 text-sm text-[var(--ink-soft)]">{count} of {goal} fireflies found</p>
      </div>
      <div className="relative h-48 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface-tint)]" aria-label="Firefly garden">
        <div className="absolute -bottom-12 -left-7 h-28 w-[65%] rounded-[50%] bg-[color:color-mix(in_srgb,var(--green)_24%,var(--surface))]" />
        <div className="absolute -bottom-14 -right-7 h-28 w-[60%] rounded-[50%] bg-[color:color-mix(in_srgb,var(--accent)_18%,var(--surface))]" />
        <span className="absolute right-5 top-4 text-3xl text-[var(--ink-faint)]" aria-hidden="true">☾</span>
        {done ? (
          <span className="absolute inset-0 grid place-items-center text-5xl text-[var(--accent)]" aria-label="Fireflies found">✦ ✧ ✦</span>
        ) : (
          <button
            className="absolute grid h-[72px] w-[72px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-[#b99442] bg-[#fff4c9] text-3xl text-[#8b6a24] shadow-[0_0_24px_8px_rgb(255_221_126_/_35%)] transition-[left,top] duration-700 motion-reduce:transition-none focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            style={position}
            aria-label="Catch the glowing firefly"
            onClick={() => setCount(value => Math.min(goal, value + 1))}
          >
            ✦
          </button>
        )}
      </div>
      {done && <button className={primaryButton} onClick={onComplete}><Icon name="check" size={18} /> Finish activity</button>}
    </div>
  );
}

type Shape = 'square' | 'left' | 'right';
interface MosaicPiece {
  cell: number;
  shape: Shape;
  color: string;
  name: string;
}

const mosaics: { title: string; pieces: MosaicPiece[] }[] = [
  { title: 'A little sailboat', pieces: [
    { cell: 1, shape: 'left', color: '#4f80ac', name: 'Blue triangle' },
    { cell: 4, shape: 'right', color: '#8267af', name: 'Purple triangle' },
    { cell: 6, shape: 'right', color: '#ab603a', name: 'Rust triangle' },
    { cell: 7, shape: 'square', color: '#ab603a', name: 'Rust square' },
    { cell: 8, shape: 'left', color: '#ab603a', name: 'Rust triangle' },
  ] },
  { title: 'A hillside cabin', pieces: [
    { cell: 0, shape: 'left', color: '#3f795e', name: 'Green triangle' },
    { cell: 1, shape: 'right', color: '#3f795e', name: 'Green triangle' },
    { cell: 3, shape: 'square', color: '#a86b47', name: 'Amber square' },
    { cell: 4, shape: 'square', color: '#a86b47', name: 'Amber square' },
    { cell: 6, shape: 'square', color: '#6686ae', name: 'Slate blue square' },
    { cell: 7, shape: 'square', color: '#a86b47', name: 'Amber square' },
  ] },
];

function ShapeTile({ piece, faded = false }: { piece: MosaicPiece; faded?: boolean }) {
  const clipPath = piece.shape === 'square' ? undefined : piece.shape === 'left'
    ? 'polygon(0 100%, 100% 100%, 0 0)'
    : 'polygon(0 100%, 100% 0, 100% 100%)';
  return <span aria-hidden="true" className={`block h-10 w-10 ${faded ? 'opacity-30' : ''}`} style={{ backgroundColor: piece.color, clipPath }} />;
}

export function MosaicWorkshop({ onComplete }: { onComplete: () => void }) {
  const [level, setLevel] = useState(0);
  const [selected, setSelected] = useState<number>();
  const [placed, setPlaced] = useState<Record<number, number>>({});
  const [hint, setHint] = useState('');
  const mosaic = mosaics[level];
  if (!mosaic) throw new Error(`Mosaic ${level + 1} is unavailable.`);
  const { title, pieces } = mosaic;
  const complete = Object.keys(placed).length === pieces.length;
  const remaining = pieces.filter(piece => !Object.values(placed).includes(piece.cell));

  function reset() {
    setPlaced({});
    setSelected(undefined);
    setHint('');
  }

  function nextMosaic() {
    if (level + 1 === mosaics.length) {
      onComplete();
      return;
    }
    reset();
    setLevel(index => index + 1);
  }

  return (
    <div className="grid gap-5">
      <div>
        <p className="m-0 text-sm text-[var(--ink-faint)]">Mosaic {level + 1} of {mosaics.length}</p>
        <h2 className="mb-0 mt-2 text-xl font-semibold text-[var(--ink)]">{title}</h2>
        <p className="mb-0 mt-2 text-sm leading-6 text-[var(--ink-soft)]">Choose a tile, then tap its matching space. No dragging needed.</p>
      </div>
      <div className="grid justify-items-center gap-4 rounded-2xl bg-[var(--surface-tint)] p-4">
        <div className="grid aspect-square w-full max-w-[300px] grid-cols-3 gap-1" aria-label={`${title} mosaic board`}>
          {Array.from({ length: 9 }, (_, cell) => {
            const target = pieces.find(piece => piece.cell === cell);
            if (!target) return <span key={cell} className="rounded-lg bg-[color:color-mix(in_srgb,var(--surface)_55%,transparent)]" aria-hidden="true" />;
            const placedCell = Object.entries(placed).find(([, sourceCell]) => Number(sourceCell) === target.cell);
            const actualPiece = placedCell ? pieces.find(piece => piece.cell === Number(placedCell[0])) : undefined;
            return (
              <button
                key={cell}
                className="grid aspect-square place-items-center rounded-lg border border-dashed border-[var(--ink-faint)] bg-[var(--surface)] disabled:cursor-default"
                aria-label={`${target.name} space, tile ${cell + 1}`}
                disabled={Boolean(actualPiece)}
                onClick={() => {
                  const piece = pieces.find(item => item.cell === selected);
                  if (!piece) { setHint('Choose a tile from the tray first.'); return; }
                  if (piece.shape !== target.shape || piece.color !== target.color) { setHint('That tile belongs in a different space.'); return; }
                  setPlaced(previous => ({ ...previous, [cell]: piece.cell }));
                  setSelected(undefined);
                  setHint('');
                }}
              >
                <ShapeTile piece={actualPiece ?? target} faded={!actualPiece} />
              </button>
            );
          })}
        </div>
        <p className="m-0 text-sm text-[var(--ink-soft)]">{Object.keys(placed).length} of {pieces.length} tiles placed</p>
      </div>
      {!complete && (
        <div className="flex flex-wrap gap-3">
          {remaining.map(piece => (
            <button
              key={piece.cell}
              className={`grid min-h-20 min-w-24 flex-1 place-items-center gap-1 rounded-xl border-2 bg-[var(--surface)] px-3 py-2 text-sm font-semibold text-[var(--ink)] ${selected === piece.cell ? 'border-[var(--accent)]' : 'border-[var(--line)]'}`}
              aria-label={`${piece.name} piece`}
              aria-pressed={selected === piece.cell}
              onClick={() => { setSelected(piece.cell); setHint(''); }}
            >
              <ShapeTile piece={piece} />{piece.name}
            </button>
          ))}
        </div>
      )}
      {hint && <p className="m-0 rounded-lg bg-[var(--surface-tint)] px-4 py-3 text-sm leading-6 text-[var(--ink-soft)]" aria-live="polite">{hint}</p>}
      {complete ? (
        <button className={primaryButton} onClick={nextMosaic}><Icon name="check" size={18} /> {level + 1 === mosaics.length ? 'Finish activity' : 'Next mosaic'}</button>
      ) : (
        <button className={secondaryButton} onClick={reset}><Icon name="refresh" size={17} /> Reset pieces</button>
      )}
    </div>
  );
}

const capacity = 3;
const charmColors = ['#426d9e', '#8f556e', '#35765e', '#995c34'];
const shelves = ['Left', 'Middle', 'Right'];
function requiredAt<T>(values: readonly T[], index: number, label: string): T {
  const value = values[index];
  if (value === undefined) throw new Error(`${label} is unavailable.`);
  return value;
}

const stackLevels: { initial: number[][]; goal: number[][] }[] = [
  { initial: [[1], [2, 3], []], goal: [[1, 3], [2], []] },
  { initial: [[2, 1], [4, 3], []], goal: [[1, 2], [3, 4], []] },
  { initial: [[2, 4], [1, 3], []], goal: [[1, 2], [3, 4], []] },
];
const firstStackLevel = requiredAt(stackLevels, 0, 'The first charm display');

export function moveCharm(stacks: number[][], from: number, to: number): number[][] | null {
  if (from === to || !stacks[from]?.length || stacks[to]?.length === capacity) return null;
  const charm = stacks[from][stacks[from].length - 1];
  if (charm === undefined) return null;
  return stacks.map((stack, index) => index === from ? stack.slice(0, -1) : index === to ? [...stack, charm] : [...stack]);
}

export function CharmStacks({ onComplete }: { onComplete: () => void }) {
  const [level, setLevel] = useState(0);
  const [history, setHistory] = useState<number[][][]>([firstStackLevel.initial.map(stack => [...stack])]);
  const [selected, setSelected] = useState<number>();
  const [hint, setHint] = useState('');
  const display = requiredAt(stackLevels, level, `Charm display ${level + 1}`);
  const board = requiredAt(history, history.length - 1, 'The current charm board');
  const { goal, initial } = display;
  const complete = board.every((stack, index) => stack.join(',') === (goal[index] ?? []).join(','));

  function tapShelf(index: number) {
    setHint('');
    const targetStack = board[index];
    if (!targetStack) {
      setHint('That shelf is not available. Please choose another one.');
      return;
    }
    if (selected === undefined) {
      if (targetStack.length) setSelected(index);
      return;
    }
    if (selected === index) {
      setSelected(undefined);
      return;
    }
    const sourceStack = board[selected];
    if (!sourceStack) {
      setSelected(undefined);
      setHint('That charm is no longer on the shelf. Please choose again.');
      return;
    }
    const moved = moveCharm(board, selected, index);
    if (!moved) {
      setHint('That shelf is full. Try an open shelf.');
      return;
    }
    setHistory(previous => [...previous, moved]);
    setSelected(undefined);
  }

  function nextDisplay() {
    if (level + 1 === stackLevels.length) {
      onComplete();
      return;
    }
    const next = stackLevels[level + 1];
    if (!next) throw new Error(`Charm display ${level + 2} is unavailable.`);
    setLevel(index => index + 1);
    setHistory([next.initial.map(stack => [...stack])]);
    setSelected(undefined);
    setHint('');
  }

  return (
    <div className="grid gap-5">
      <div>
        <p className="m-0 text-sm text-[var(--ink-faint)]">Display {level + 1} of {stackLevels.length}</p>
        <h2 className="mb-0 mt-2 text-xl font-semibold text-[var(--ink)]">Match the display</h2>
        <p className="mb-0 mt-2 text-sm leading-6 text-[var(--ink-soft)]">Tap a shelf to select its top charm, then tap another shelf to move it.</p>
      </div>
      <div className="grid gap-3 rounded-2xl bg-[var(--surface-tint)] p-4">
        <p className="m-0 text-sm font-semibold text-[var(--ink-soft)]">Target · {goal.map((stack, index) => `${shelves[index]} ${stack.join(', ') || 'empty'}`).join(' · ')}</p>
        <div className="flex justify-center gap-3">
          {goal.map((stack, index) => (
            <div key={index} aria-label={`${shelves[index]} target shelf ${stack.join(', ') || 'empty'}`} className="flex min-h-24 w-16 flex-col-reverse items-center justify-start gap-1 border-b-2 border-[var(--ink-faint)] pb-1">
              {stack.map(value => <span key={value} className="grid h-7 w-7 place-items-center rounded-lg text-xs font-bold text-white" style={{ backgroundColor: charmColors[value - 1] }}>{value}</span>)}
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-3 rounded-2xl bg-[color:color-mix(in_srgb,var(--green)_12%,var(--surface))] p-4">
        {selected !== undefined && board[selected] && <p className="m-0 text-sm text-[var(--ink-soft)]">Charm {board[selected].at(-1)} selected</p>}
        <div className="grid grid-cols-3 gap-2">
          {board.map((stack, index) => (
            <button
              key={index}
              className={`flex min-h-44 flex-col-reverse items-center justify-start gap-1 rounded-xl border-2 bg-[var(--surface)] p-2 ${selected === index ? 'border-[var(--accent)]' : 'border-[var(--line)]'}`}
              aria-label={`${shelves[index]} shelf, ${stack.length ? `${stack.join(', ')} from bottom` : 'empty'}`}
              aria-pressed={selected === index}
              onClick={() => tapShelf(index)}
            >
              {stack.map(value => <span key={value} className="grid h-10 w-10 place-items-center rounded-xl border-t-2 border-white/40 text-lg font-bold text-white" style={{ backgroundColor: charmColors[value - 1] }}>{value}</span>)}
              <span className="mt-1 text-sm font-semibold text-[var(--ink)]">{shelves[index]}</span>
            </button>
          ))}
        </div>
        <p className="m-0 text-sm text-[var(--ink-soft)]">{history.length - 1} moves</p>
      </div>
      {hint && <p className="m-0 rounded-lg bg-[var(--surface-tint)] px-4 py-3 text-sm leading-6 text-[var(--ink-soft)]" aria-live="polite">{hint}</p>}
      {complete ? (
        <div className="grid gap-3">
          <p className="m-0 rounded-lg bg-[color:color-mix(in_srgb,var(--green)_12%,var(--surface))] px-4 py-3 text-sm leading-6 text-[var(--green)]" aria-live="polite">The charms match the display.</p>
          <button className={primaryButton} onClick={nextDisplay}><Icon name="check" size={18} /> {level + 1 === stackLevels.length ? 'Finish activity' : 'Next display'}</button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <button className={secondaryButton} disabled={history.length < 2} onClick={() => { setHistory(previous => previous.slice(0, -1)); setSelected(undefined); setHint(''); }}>
            Undo move
          </button>
          <button className={secondaryButton} onClick={() => { setHistory([initial.map(stack => [...stack])]); setSelected(undefined); setHint(''); }}>
            <Icon name="refresh" size={17} /> Reset display
          </button>
        </div>
      )}
    </div>
  );
}

