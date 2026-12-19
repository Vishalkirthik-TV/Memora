export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string;
  role: 'patient' | 'caregiver' | null;
  setup: 'started' | 'complete' | 'legacy';
}

declare global {
  namespace Express {
    interface Request {
      ownerId?: string;
      authUser?: AuthenticatedUser;
    }
  }
}

export {};
