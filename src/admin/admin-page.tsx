import { ACCOUNT_CHECK_FAILED_MESSAGE, useCurrentMember } from '../members/current-member';
import { SignInLink } from '../members/sign-in-link';
import { MembersSection } from './members-section';
import { TournamentsSection } from './tournaments-section';

const NOT_AN_ADMIN_MESSAGE = 'Only an Admin can see this page';

function AdminContent() {
  const currentMember = useCurrentMember();

  if (currentMember.status === 'signedOut') return <SignInLink className="sign-in-to-admin">Sign in</SignInLink>;
  if (currentMember.status === 'failed') return <p role="alert">{ACCOUNT_CHECK_FAILED_MESSAGE}</p>;
  if (currentMember.status !== 'signedIn') return null;
  if (!currentMember.me.isAdmin) return <p>{NOT_AN_ADMIN_MESSAGE}</p>;

  return (
    <>
      <MembersSection ownMemberId={currentMember.me.id} />
      <TournamentsSection />
    </>
  );
}

export function AdminPage() {
  return (
    <section className="admin-page">
      <h1>Admin</h1>
      <AdminContent />
    </section>
  );
}
