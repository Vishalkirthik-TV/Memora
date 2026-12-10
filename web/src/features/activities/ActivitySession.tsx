import { useEffect } from 'react';
import Icon from '../../components/Icon';
import type { ActivityDefinition } from './catalog';
import GuidedActivity from './GuidedActivity';
import { CharmStacks, FireflyGlade, LanternTrail, MosaicWorkshop, PicnicBaskets } from './HandsOnGames';
import { GardenPairs, LanternDetails, PhotoRecall } from './MatchingGames';
import PromptGame from './PromptGame';

const instructions: Record<ActivityDefinition['id'], string> = {
  'look-again': 'Look at a small scene, then remember one detail.',
  'pick-category': 'Choose the item that belongs in a familiar group.',
  'put-in-order': 'Choose what could come next in an everyday activity.',
  'garden-pairs': 'Turn over two cards to find a matching pair.',
  'lantern-trail': 'Study the lantern order, then tap the same garden plots.',
  'picnic-baskets': 'Pick an item from the table, then tap the basket where it belongs.',
  'firefly-glade': 'Tap each glowing firefly as it appears in the glade.',
  'mosaic-workshop': 'Choose a tile, then tap its matching space on the board.',
  'charm-stacks': 'Tap a shelf to select its top charm, then tap another shelf to move it.',
  'photo-recall': 'Look at each object for as long as you like, then recall what you saw.',
  'lantern-details': 'Look closely at the lanterns and tap the one that is a little different.',
  'quiet-pause': 'Take a quiet guided moment. Keep your breathing natural and pause whenever you wish.',
  'gentle-movement': 'Try optional seated movements only if they feel comfortable. Pause whenever you wish.',
};

export default function ActivitySession({ activity, onBack, onComplete }: {
  activity: ActivityDefinition;
  onBack: () => void;
  onComplete: () => void;
}) {
  useEffect(() => () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  function readInstructions() {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(`${activity.title}. ${instructions[activity.id]}`));
  }

  return (
    <section className="mx-auto grid max-w-[860px] gap-5">
      <button className="inline-flex min-h-11 w-fit items-center gap-2 rounded-xl px-2.5 text-sm font-semibold tracking-[-0.015em] text-[var(--ink-soft)] transition hover:text-[var(--accent)] active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-orange)]" onClick={onBack}>
        <Icon name="back" size={18} /> All activities
      </button>
      <div className="grid gap-5 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[inset_0_1px_0_var(--specular),var(--card-shadow)] sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[var(--accent-pale)] text-[var(--accent)]">
              <Icon name={activity.icon} size={27} />
            </span>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[.1em] text-[var(--ink-faint)]">{activity.category}</span>
              <h1 className="mb-0 mt-1 text-2xl font-bold leading-tight tracking-[-0.03em] text-[var(--ink)]">{activity.title}</h1>
            </div>
          </div>
          {'speechSynthesis' in window && (
            <button className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--control-border)] bg-[var(--surface-muted)] px-4 text-[13px] font-semibold tracking-[-0.015em] text-[var(--ink)] shadow-[inset_0_1px_0_var(--specular),var(--button-shadow)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-[0.97]" onClick={readInstructions}>
              <Icon name="volume" size={17} /> Read instructions
            </button>
          )}
        </div>
        <p className="m-0 border-b border-[var(--line)] pb-5 text-sm leading-7 text-[var(--ink-soft)]">{activity.description}</p>
        <div aria-label={`${activity.title} activity`} className="grid gap-5">
          {activity.id === 'look-again' || activity.id === 'pick-category' || activity.id === 'put-in-order' ? (
            <PromptGame activityId={activity.id} onComplete={onComplete} />
          ) : activity.id === 'garden-pairs' ? (
            <GardenPairs onComplete={onComplete} />
          ) : activity.id === 'lantern-trail' ? (
            <LanternTrail onComplete={onComplete} />
          ) : activity.id === 'picnic-baskets' ? (
            <PicnicBaskets onComplete={onComplete} />
          ) : activity.id === 'firefly-glade' ? (
            <FireflyGlade onComplete={onComplete} />
          ) : activity.id === 'mosaic-workshop' ? (
            <MosaicWorkshop onComplete={onComplete} />
          ) : activity.id === 'charm-stacks' ? (
            <CharmStacks onComplete={onComplete} />
          ) : activity.id === 'photo-recall' ? (
            <PhotoRecall onComplete={onComplete} />
          ) : activity.id === 'lantern-details' ? (
            <LanternDetails onComplete={onComplete} />
          ) : (
            <GuidedActivity activityId={activity.id} onComplete={onComplete} />
          )}
        </div>
        <p className="m-0 flex items-start gap-2 border-t border-[var(--line)] pt-4 text-xs leading-5 text-[var(--ink-faint)]">
          <Icon name="heart" size={15} className="mt-0.5 shrink-0 text-[var(--green)]" />
          There are no scores or penalties. Take a break or return to the activity library whenever you like.
        </p>
      </div>
    </section>
  );
}

