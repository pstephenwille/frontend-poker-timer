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

export const RecheckMeContext = createContext<(() => Promise<void>) | null>(null);

export function useCurrentMember(): CurrentMemberState {
  const state = useContext(CurrentMemberContext);
  if (!state) throw new Error('useCurrentMember must be used inside a CurrentMemberProvider');

  return state;
}

/** A new username or avatar changes the header without the page reload that signing in or out brings, so the header needs telling. */
export function useReplaceMe(): (me: Me) => void {
  const replaceMe = useContext(ReplaceMeContext);
  if (!replaceMe) throw new Error('useReplaceMe must be used inside a CurrentMemberProvider');

  return replaceMe;
}

/** Another Admin can remove this one's Admin role mid-session; the backend's 403 admin_only is the only sign of it. */
export function useRecheckMe(): () => Promise<void> {
  const recheckMe = useContext(RecheckMeContext);
  if (!recheckMe) throw new Error('useRecheckMe must be used inside a CurrentMemberProvider');

  return recheckMe;
}
