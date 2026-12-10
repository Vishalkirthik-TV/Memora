import { useState } from 'react';
import type { ActivityKind } from './catalog';
import { promptRounds } from './catalog';
import Icon from '../../components/Icon';

type PromptKind = Extract<ActivityKind, 'look-again' | 'pick-category' | 'put-in-order'>;

const buttonClass = 'min-h-16 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-left text-base font-semibold text-[var(--ink)] transition hover:border-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60';
const primaryButton = 'inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-base font-semibold text-white transition hover:bg-[var(--accent-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]';

export default function PromptGame({ activityId, onComplete }: {
  activityId: PromptKind;
  onComplete: () => void;
}) {
  const rounds = promptRounds[activityId];
  const [started, setStarted] = useState(false);
  const [roundCount, setRoundCount] = useState(2);
  const [roundIndex, setRoundIndex] = useState(0);
  const [showingClue, setShowingClue] = useState(activityId === 'look-again');
  const [answer, setAnswer] = useState('');
  const round = rounds[roundIndex];
  if (!round) throw new Error(`Prompt round ${roundIndex + 1} is unavailable for ${activityId}.`);
  const correct = answer === round.answer;

  function advance() {
    if (roundIndex + 1 === roundCount) {
      onComplete();
      return;
    }
    setRoundIndex(index => index + 1);
    setShowingClue(activityId === 'look-again');
    setAnswer('');
  }

  if (!started) {
    return (
      <div className="grid gap-5">
        <p className="text-sm leading-7 text-[var(--ink-soft)]">Choose a short or longer set. There is no timer, and you can skip a question whenever you like.</p>
        <div className="grid grid-cols-2 gap-3">
          {[2, 4].map(count => (
            <button
              key={count}
              className={`${buttonClass} text-center ${roundCount === count ? 'border-[var(--accent)] bg-[var(--accent-pale)] text-[var(--accent)]' : ''}`}
              aria-pressed={roundCount === count}
              onClick={() => setRoundCount(count)}
            >
              {count} questions
            </button>
          ))}
        </div>
        <button className={`${primaryButton} w-full`} onClick={() => setStarted(true)}>
          <Icon name="play" size={17} /> Begin activity
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <div className="flex items-center gap-2" aria-label={`Question ${roundIndex + 1} of ${roundCount}`}>
        {Array.from({ length: roundCount }, (_, index) => (
          <span key={index} className={`h-1.5 flex-1 rounded-full ${index <= roundIndex ? 'bg-[var(--accent)]' : 'bg-[var(--line)]'}`} />
        ))}
        <span className="ml-2 whitespace-nowrap text-xs text-[var(--ink-faint)]">Question {roundIndex + 1} of {roundCount}</span>
      </div>

      {showingClue && round.preview ? (
        <div className="grid justify-items-center gap-4 rounded-2xl bg-[var(--surface-tint)] p-6 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-[var(--accent-pale)] text-[var(--accent)]">
            <Icon name={activityId === 'look-again' ? 'eye' : 'spark'} size={30} />
          </span>
          <p className="text-lg font-semibold leading-7 text-[var(--ink)]">{round.preview}</p>
          <p className="text-sm leading-6 text-[var(--ink-soft)]">Take a moment to look. Continue when you are ready.</p>
          <button className={`${primaryButton} w-full`} onClick={() => setShowingClue(false)}>
            Show the question <Icon name="arrow" size={16} />
          </button>
        </div>
      ) : (
        <>
          <h2 className="m-0 text-xl font-semibold leading-8 text-[var(--ink)]">{round.question}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {round.options.map(option => (
              <button
                key={option}
                className={`${buttonClass} ${answer === option && correct ? 'border-[var(--green)] bg-[color:color-mix(in_srgb,var(--green)_10%,var(--surface))]' : ''}`}
                aria-pressed={answer === option}
                onClick={() => setAnswer(option)}
              >
                {option}
              </button>
            ))}
          </div>
          <div className="min-h-12" aria-live="polite">
            {answer && (
              <p className={`m-0 rounded-lg px-4 py-3 text-sm leading-6 ${correct ? 'bg-[color:color-mix(in_srgb,var(--green)_12%,var(--surface))] text-[var(--green)]' : 'bg-[var(--surface-tint)] text-[var(--ink-soft)]'}`}>
                {correct ? 'You found it. Nice noticing.' : 'Take another look, or choose a different answer when you are ready.'}
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {round.preview && !correct && (
              <button className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-base font-semibold text-[var(--ink)]" onClick={() => { setAnswer(''); setShowingClue(true); }}>
                <Icon name="eye" size={17} /> Show the clue again
              </button>
            )}
            <button className={primaryButton} onClick={advance}>
              {correct ? roundIndex + 1 === roundCount ? 'Finish activity' : 'Next question' : roundIndex + 1 === roundCount ? 'Finish for now' : 'Skip this question'}
              <Icon name="arrow" size={16} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

