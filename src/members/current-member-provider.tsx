import type { Me } from '@pstephenwille/poker-timer-contracts';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { CurrentMemberContext, RecheckMeContext, ReplaceMeContext, type CurrentMemberState } from './current-member';
import { fetchMe } from './me-api';

async function checkWhoIsSignedIn(): Promise<CurrentMemberState> {
  try {
    const me = await fetchMe();

    return me ? { status: 'signedIn', me } : { status: 'signedOut' };
  } catch (error) {
    console.error('Your account could not be checked', error);

    return { status: 'failed' };
  }
}

/** Checked once per page load, since signing in and out both reload the page, and again when the backend says the role has changed. */
export function CurrentMemberProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CurrentMemberState>({ status: 'checking' });
  const isMountedRef = useRef(true);

  const showWhoIsSignedIn = useCallback((checkedState: CurrentMemberState) => {
    if (isMountedRef.current) setState(checkedState);
  }, []);

  useEffect(function checkOnPageLoad() {
    isMountedRef.current = true;
    void checkWhoIsSignedIn().then(showWhoIsSignedIn);

    return () => {
      isMountedRef.current = false;
    };
  }, [showWhoIsSignedIn]);

  const recheckMe = useCallback(() => checkWhoIsSignedIn().then(showWhoIsSignedIn), [showWhoIsSignedIn]);

  const replaceMe = useCallback((me: Me) => setState({ status: 'signedIn', me }), []);

  return (
    <CurrentMemberContext value={state}>
      <ReplaceMeContext value={replaceMe}>
        <RecheckMeContext value={recheckMe}>{children}</RecheckMeContext>
      </ReplaceMeContext>
    </CurrentMemberContext>
  );
}
