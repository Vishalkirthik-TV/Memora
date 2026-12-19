export interface User {
  setup?: 'legacy' | 'started' | 'complete';
  role?: 'patient' | 'caregiver' | null;
  id: string;
  email: string;
  displayName: string;
}

export interface Person {
  isMember?: boolean;
  id: string;
  name: string;
  relationship: string;
  phone: string | null;
  birthday?: string | null;
  conversationStarters?: string[];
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

export type PersonInput = Pick<Person, 'name' | 'relationship' | 'context'> & { phone: string };
export type MemoryInput = Pick<Memory, 'title' | 'detail' | 'triggerPhrase' | 'personId'>;
