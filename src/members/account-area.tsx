import { AccountMenu } from './account-menu';
import { useCurrentMember } from './current-member';
import { SignInLink } from './sign-in-link';

const PRIVACY_POLICY_PATH = '/privacy.html';

/** Opens in a new tab, so following it never ends a game in progress. */
function PrivacyLink() {
  return <a className="privacy-link" href={PRIVACY_POLICY_PATH} target="_blank" rel="noopener">Privacy</a>;
}

export function AccountArea() {
  const currentMember = useCurrentMember();

  if (currentMember.status === 'signedIn') return <AccountMenu me={currentMember.me} />;
  if (currentMember.status === 'signedOut') {
    return (
      <>
        <SignInLink className="sign-in">Sign in</SignInLink>
        <PrivacyLink />
      </>
    );
  }

  return null;
}
