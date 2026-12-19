import * as React from 'react';
import { useCircleFlow, type Call } from '../web/src/features/circle/useCircleFlow';

export * from '../web/src/features/circle/useCircleFlow';

export function useCircle(call: Call, invite: string, clearInvite: () => void, startInSettings = false) {
  return useCircleFlow(React, call, invite, clearInvite, startInSettings);
}
