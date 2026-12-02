import type { MemberProfile } from '@pstephenwille/poker-timer-contracts';
import { useEffect, useState } from 'react';
import { fetchMemberProfile } from './member-profile-api';

export type MemberProfileState =
  | { status: 'loading' }
  | { status: 'loaded'; profile: MemberProfile }
  | { status: 'failed' };

export function useMemberProfile(memberId: string): MemberProfileState {
  const [state, setState] = useState<MemberProfileState>({ status: 'loading' });

  useEffect(function loadMemberProfile() {
    let isStillMounted = true;

    fetchMemberProfile(memberId)
      .then((profile) => {
        if (isStillMounted) setState({ status: 'loaded', profile });
      })
      .catch((error: unknown) => {
        console.error('The Member profile could not be loaded', error);
        if (isStillMounted) setState({ status: 'failed' });
      });

    return () => {
      isStillMounted = false;
    };
  }, [memberId]);

  return state;
}
