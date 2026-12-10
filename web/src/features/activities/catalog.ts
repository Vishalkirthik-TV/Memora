import type { IconName } from '../../components/Icon';

export type ActivityCategory = 'Games' | 'Quick prompts' | 'Calm moments';
export type ActivityKind =
  | 'look-again'
  | 'pick-category'
  | 'put-in-order'
  | 'garden-pairs'
  | 'lantern-trail'
  | 'picnic-baskets'
  | 'firefly-glade'
  | 'mosaic-workshop'
  | 'charm-stacks'
  | 'photo-recall'
  | 'lantern-details'
  | 'quiet-pause'
  | 'gentle-movement';

export interface ActivityDefinition {
  id: ActivityKind;
  title: string;
  category: ActivityCategory;
  description: string;
  icon: IconName;
  length: string;
}

export interface PromptRound {
  preview?: string;
  question: string;
  options: readonly string[];
  answer: string;
}

export const activityCatalog: readonly ActivityDefinition[] = [
  { id: 'mosaic-workshop', title: 'Mosaic workshop', category: 'Games', description: 'Make a little picture by matching each tile to its place.', icon: 'spark', length: '2 mosaics' },
  { id: 'charm-stacks', title: 'Charm stacks', category: 'Games', description: 'Move the top charms between shelves to match a display.', icon: 'memory', length: '3 displays' },
  { id: 'photo-recall', title: 'Photo recall', category: 'Games', description: 'Take a quiet look at familiar objects, then see what you remember.', icon: 'heart', length: '2 rounds' },
  { id: 'lantern-details', title: 'Lantern details', category: 'Games', description: 'Notice the small detail that makes one lantern different.', icon: 'sun', length: '3 rounds' },
  { id: 'lantern-trail', title: 'Lantern trail', category: 'Games', description: 'Follow a gentle sequence of glowing garden plots.', icon: 'leaf', length: '3 or 4 lanterns' },
  { id: 'picnic-baskets', title: 'Picnic baskets', category: 'Games', description: 'Choose a picnic item, then find the basket where it belongs.', icon: 'people', length: '3 or 6 items' },
  { id: 'firefly-glade', title: 'Firefly glade', category: 'Games', description: 'Tap the firefly as it drifts around the garden.', icon: 'spark', length: '3 or 5 fireflies' },
  { id: 'garden-pairs', title: 'Garden pairs', category: 'Games', description: 'Turn over the garden cards and find the matching pairs.', icon: 'leaf', length: '2 pairs' },
  { id: 'look-again', title: 'Look again', category: 'Quick prompts', description: 'Look at a small scene, then recall one detail when you are ready.', icon: 'eye', length: '2 or 4 questions' },
  { id: 'pick-category', title: 'Pick the category', category: 'Quick prompts', description: 'Choose the item that belongs in a familiar group.', icon: 'memory', length: '2 or 4 questions' },
  { id: 'put-in-order', title: 'Put it in order', category: 'Quick prompts', description: 'Choose what could come next in an everyday activity.', icon: 'layers', length: '2 or 4 questions' },
  { id: 'quiet-pause', title: 'Quiet pause', category: 'Calm moments', description: 'Take a quiet, guided moment at your own pace.', icon: 'moon', length: '1 or 3 minutes' },
  { id: 'gentle-movement', title: 'Gentle movement', category: 'Calm moments', description: 'Try a few optional, seated movements with time to pause.', icon: 'body', length: '1 or 3 minutes' },
];

export const promptRounds: Record<'look-again' | 'pick-category' | 'put-in-order', readonly PromptRound[]> = {
  'look-again': [
    { preview: 'A travel bag by the door', question: 'What was by the door?', options: ['A shirt', 'A mug', 'A bag'], answer: 'A bag' },
    { preview: 'An apple on a blue plate', question: 'Which fruit was on the plate?', options: ['An orange', 'An apple', 'A banana'], answer: 'An apple' },
    { preview: 'A white mug beside a lamp', question: 'What was beside the lamp?', options: ['A mug', 'A book', 'A clock'], answer: 'A mug' },
    { preview: 'A green umbrella by the stairs', question: 'What color was the umbrella?', options: ['Blue', 'Yellow', 'Green'], answer: 'Green' },
  ],
  'pick-category': [
    { question: 'Which one is a fruit?', options: ['Pear', 'Spoon', 'Scarf'], answer: 'Pear' },
    { question: 'Which one would you wear?', options: ['Teapot', 'Gloves', 'Apple'], answer: 'Gloves' },
    { question: 'Which one is a tool?', options: ['Towel', 'Peach', 'Hammer'], answer: 'Hammer' },
    { question: 'Which one would you drink from?', options: ['Cup', 'Book', 'Shoe'], answer: 'Cup' },
  ],
  'put-in-order': [
    { question: 'You have put a letter in an envelope. What comes next?', options: ['Write the address', 'Open the letter', 'Read the reply'], answer: 'Write the address' },
    { question: 'You have poured water in a plant pot. What would you put away?', options: ['The plant', 'The watering can', 'The windowsill'], answer: 'The watering can' },
    { question: 'You have tied your walking shoes. What could you do next?', options: ['Hang up your coat', 'Wash your shoes', 'Step outside'], answer: 'Step outside' },
    { question: 'You have buttered your toast. What could you do next?', options: ['Eat the toast', 'Put the bread in the toaster', 'Buy a loaf'], answer: 'Eat the toast' },
  ],
};

export const activityCategories: readonly ActivityCategory[] = ['Games', 'Quick prompts', 'Calm moments'];

