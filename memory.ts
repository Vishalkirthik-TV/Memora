export type Kind = 'Memory' | 'Person' | 'Item' | 'Reminder';
export const kinds: readonly Kind[] = ['Memory', 'Person', 'Item', 'Reminder'];

export type Entry = {
  id: string;
  kind: Kind;
  title: string;
  detail: string;
  createdAt: number;
  photo?: string;
  isMember?: boolean;
  phone?: string;
  birthday?: string;
  conversationStarters?: string[];
  personId?: string;
  triggerPhrase?: string;
  cloudId?: string;
  audio?: string;
  due?: number;
  notificationId?: string;
};

const ignored = new Set('a an the is are was were where what who when how did do i my me it in on at to with of and have has find can you please'.split(' '));

function words(value: string) {
  return new Set(value.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)
    ?.filter(word => !ignored.has(word)) ?? []);
}

export function searchEntries(entries: Entry[], query: string) {
  if (!query.trim()) return entries;
  const wanted = words(query);
  return entries.flatMap(entry => {
    const title = words(entry.title);
    const detail = words(entry.detail);
    const score = [...wanted].reduce((sum, word) => sum + (title.has(word) ? 4 : detail.has(word) ? 1 : 0), 0);
    return score ? [{ entry, score }] : [];
  }).sort((a, b) => b.score - a.score || b.entry.createdAt - a.entry.createdAt)
    .map(result => result.entry);
}

export function inferNote(text: string): Pick<Entry, 'kind' | 'title' | 'detail'> {
  const note = text.trim();
  const location = note.match(/\b(?:put|left|kept|placed|stored)\s+(?:my |the )?(.+?)\s+(in|on|at|under|by|next to|inside)\s+(.+?)[.!?]*$/i);
  if (location) {
    return { kind: 'Item', title: location[1].trim(), detail: location[2] + ' ' + location[3].trim() };
  }
  return { kind: 'Memory', title: note.length > 70 ? note.slice(0, 67).trimEnd() + '…' : note, detail: note };
}

