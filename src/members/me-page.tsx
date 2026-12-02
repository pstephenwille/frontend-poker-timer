import type { Me, MemberProfile } from '@pstephenwille/poker-timer-contracts';
import { formatDollars, formatWinCount, formatWinRate } from '../leaderboard/format';
import { handName } from '../leaderboard/hand-names';
import { MemberAvatar } from '../leaderboard/member-avatar';
import { ACCOUNT_CHECK_FAILED_MESSAGE, useCurrentMember } from './current-member';
import { SignInLink } from './sign-in-link';
import { useMemberProfile } from './use-member-profile';

const HAND_WINS_HEADING_ID = 'me-hand-wins-heading';

function HandWins({ handBreakdown }: { handBreakdown: MemberProfile['handBreakdown'] }) {
  return (
    <>
      <h3 id={HAND_WINS_HEADING_ID}>Wins by Winning Hand</h3>
      <ul className="me-hand-wins" aria-labelledby={HAND_WINS_HEADING_ID}>
        {handBreakdown.map((handWins) => (
          <li key={handWins.hand}>{handName(handWins.hand)}: {formatWinCount(handWins.wins)}</li>
        ))}
      </ul>
    </>
  );
}

function MemberStats({ profile }: { profile: MemberProfile }) {
  return (
    <section className="me-stats" aria-label="Stats">
      <dl>
        <dt>Tournaments played</dt>
        <dd>{profile.tournamentsPlayed}</dd>
        <dt>Wins</dt>
        <dd>{profile.wins}</dd>
        {profile.winRate !== null && (
          <>
            <dt>Win rate</dt>
            <dd>{formatWinRate(profile.winRate)}</dd>
          </>
        )}
        <dt>Total winnings</dt>
        <dd>{formatDollars(profile.totalWinnings)}</dd>
      </dl>
      {profile.handBreakdown.length > 0 && <HandWins handBreakdown={profile.handBreakdown} />}
    </section>
  );
}

function MemberStatsLoader({ memberId }: { memberId: string }) {
  const state = useMemberProfile(memberId);

  if (state.status === 'loading') return <p>Loading your stats…</p>;
  if (state.status === 'failed') return <p role="alert">Your stats couldn't be loaded. Reload the page to try again.</p>;

  return <MemberStats profile={state.profile} />;
}

function MemberProfileView({ me }: { me: Me }) {
  return (
    <>
      <div className="me-identity">
        <MemberAvatar displayName={me.displayName} avatarUrl={me.avatarUrl} />
        <div>
          <h2>{me.displayName}</h2>
          {me.username && <p>Username: {me.username}</p>}
        </div>
      </div>
      <MemberStatsLoader memberId={me.id} />
    </>
  );
}

function MeContent() {
  const currentMember = useCurrentMember();

  if (currentMember.status === 'signedIn') return <MemberProfileView me={currentMember.me} />;
  if (currentMember.status === 'signedOut') return <SignInLink className="sign-in-to-register">Sign in to register</SignInLink>;
  if (currentMember.status === 'failed') return <p role="alert">{ACCOUNT_CHECK_FAILED_MESSAGE}</p>;

  return null;
}

export function MePage() {
  return (
    <section className="me-page">
      <h1>Me</h1>
      <MeContent />
    </section>
  );
}
