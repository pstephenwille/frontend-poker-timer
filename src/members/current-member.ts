import type { Me } from '@pstephenwille/poker-timer-contracts';
import { createContext, useContext } from 'react';

export type CurrentMemberState =
  | { status: 'checking' }
  | { status: 'signedIn'; me: Me }
  | { status: 'signedOut' }
  | { status: 'failed' };

export const ACCOUNT_CHECK_FAILED_MESSAGE = "Couldn't check whether you're signed in. Reload the page to try again.";

export const CurrentMemberContext = createContext<CurrentMemberState | null>(null);

export const ReplaceMeContext = createContext<((me: Me) => void) | null>(null);

export function useCurrentMember(): CurrentMemberState {
  const state = useContext(CurrentMemberContext);
  if (!state) throw new Error('useCurrentMember must be used inside a CurrentMemberProvider');

  return state;
}

/** Shows a changed Me everywhere at once, such as the display name in the header after a new username. */
export function useReplaceMe(): (me: Me) => void {
  const replaceMe = useContext(ReplaceMeContext);
  if (!replaceMe) throw new Error('useReplaceMe must be used inside a CurrentMemberProvider');

  return replaceMe;
}
