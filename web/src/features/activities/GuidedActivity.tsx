import { useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import type { ActivityKind } from './catalog';

type CalmActivity = Extract<ActivityKind, 'quiet-pause' | 'gentle-movement'>;

const guidance: Record<CalmActivity, readonly string[]> = {
  'quiet-pause': [
    'Find a comfortable position.',
    'Notice one gentle sound around you.',
    'Let your breathing stay natural. There is no need to change it.',
    'Take a quiet moment before moving on.',
  ],
  'gentle-movement': [
    'Settle into a comfortable seated position.',
    'If it feels comfortable, slowly open and close your hands.',
    'Let your hands rest in your lap.',
    'Pause or skip any movement whenever you wish.',
  ],
};

const secondaryButton = 'inline-flex min-h-14 items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-base font-semibold text-[var(--ink)] transition hover:border-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]';
const primaryButton = 'inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-base font-semibold text-white transition hover:bg-[var(--accent-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]';

export default function GuidedActivity({ activityId, onComplete }: {
  activityId: CalmActivity;
  onComplete: () => void;
}) {
  const steps = guidance[activityId];
  const [duration, setDuration] = useState(60);
  const [remaining, setRemaining] = useState(60);
  const [deadline, setDeadline] = useState<number>();
  const [begun, setBegun] = useState(false);

  useEffect(() => {
    if (deadline === undefined) return;
    const timer = window.setInterval(() => {
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(next);
      if (next === 0) setDeadline(undefined);
    }, 250);
    return () => window.clearInterval(timer);
  }, [deadline]);

  const step = Math.min(steps.length - 1, Math.floor((duration - remaining) * steps.length / duration));
  const complete = begun && remaining === 0;
  const minutes = Math.floor(remaining / 60);
  const seconds = String(remaining % 60).padStart(2, '0');

  function start() {
    setBegun(true);
    setDeadline(Date.now() + remaining * 1000);
  }

  function pause() {
    if (deadline === undefined) return;
    setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    setDeadline(undefined);
  }

  return (
    <div className="grid gap-5">
      {!begun && (
        <div className="grid gap-3">
          <p className="m-0 text-sm leading-7 text-[var(--ink-soft)]">Choose a length that feels comfortable. You can pause, finish early, or skip any step.</p>
          <div className="grid grid-cols-2 gap-3">
            {[60, 180].map(value => (
              <button
                key={value}
                className={`${secondaryButton} ${duration === value ? 'border-[var(--accent)] bg-[var(--accent-pale)] text-[var(--accent)]' : ''}`}
                aria-pressed={duration === value}
                onClick={() => { setDuration(value); setRemaining(value); }}
              >
                {value === 60 ? '1 minute' : '3 minutes'}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="grid justify-items-center gap-5 rounded-2xl bg-[color:color-mix(in_srgb,var(--green)_12%,var(--surface))] px-5 py-7 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--surface)] text-[var(--green)]">
          <Icon name={activityId === 'quiet-pause' ? 'moon' : 'body'} size={29} />
        </span>
        <p className="m-0 max-w-xl text-lg font-semibold leading-8 text-[var(--ink)]" aria-live="polite">
          {complete ? 'Take your time before moving on.' : steps[step]}
        </p>
        <span className="font-mono text-4xl font-semibold tabular-nums text-[var(--green)]" aria-label={`${minutes} minutes ${seconds} seconds remaining`}>
          {minutes}:{seconds}
        </span>
      </div>
      {!begun ? (
        <button className={primaryButton} onClick={start}><Icon name="play" size={18} /> Start</button>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {!complete && (
            <button className={secondaryButton} onClick={deadline === undefined ? start : pause}>
              <Icon name={deadline === undefined ? 'play' : 'pause'} size={17} /> {deadline === undefined ? 'Resume' : 'Pause'}
            </button>
          )}
          <button className={primaryButton} onClick={onComplete}>
            <Icon name="check" size={18} /> {complete ? 'Finish session' : 'Finish whenever you like'}
          </button>
        </div>
      )}
    </div>
  );
}

