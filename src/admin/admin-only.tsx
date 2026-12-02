import type { Me } from '@pstephenwille/poker-timer-contracts';
import type { ReactNode } from 'react';
import { ACCOUNT_CHECK_FAILED_MESSAGE, useCurrentMember } from '../members/current-member';
import { SignInLink } from '../members/sign-in-link';

const NOT_AN_ADMIN_MESSAGE = 'Only an Admin can see this page';

/** Shows its content only to an Admin; a visitor signed out is offered Sign in, coming back to the same URL (Decision 65). */
export function AdminOnly({ children }: { children: (admin: Me) => ReactNode }) {
  const currentMember = useCurrentMember();

  if (currentMember.status === 'signedOut') return <SignInLink className="sign-in-to-admin">Sign in</SignInLink>;
  if (currentMember.status === 'failed') return <p role="alert">{ACCOUNT_CHECK_FAILED_MESSAGE}</p>;
  if (currentMember.status !== 'signedIn') return null;
  if (!currentMember.me.isAdmin) return <p>{NOT_AN_ADMIN_MESSAGE}</p>;

  return children(currentMember.me);
}
