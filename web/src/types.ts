export interface User {
  id: string;
  email: string;
  displayName: string;
}

export interface Person {
  id: string;
  name: string;
  relationship: string;
  context: string;
  createdAt: string;
  updatedAt: string;
  photoUrl: string | null;
}

export interface Memory {
  id: string;
  title: string;
  detail: string;
  triggerPhrase: string;
  personId: string | null;
  personName: string | null;
  status: 'approved' | 'pending';
  source: 'manual' | 'suggested';
  createdAt: string;
  updatedAt: string;
  photoUrl: string | null;
}

export type PersonInput = Pick<Person, 'name' | 'relationship' | 'context'>;
export type MemoryInput = Pick<Memory, 'title' | 'detail' | 'triggerPhrase' | 'personId'>;
