import { Username, type Me, type MemberProfile } from '@pstephenwille/poker-timer-contracts';
import { useState, type FormEvent } from 'react';
import { formatDollars, formatWinCount, formatWinRate } from '../leaderboard/format';
import { handName } from '../leaderboard/hand-names';
import { MemberAvatar } from '../leaderboard/member-avatar';
import { AvatarChanger } from './avatar-changer';
import { ACCOUNT_CHECK_FAILED_MESSAGE, useCurrentMember, useUpdateLatestMe } from './current-member';
import { updateMe, UsernameTakenError } from './me-api';
import { SignInLink } from './sign-in-link';
import { useMemberProfile } from './use-member-profile';

const HAND_WINS_HEADING_ID = 'me-hand-wins-heading';
const USERNAME_HINT_ID = 'me-username-hint';
const USERNAME_HINT = 'Shown to the group instead of your Google name';
const USERNAME_TAKEN_MESSAGE = 'That username is taken.';
const USERNAME_SAVE_FAILED_MESSAGE = "Your username couldn't be saved. Try again.";

function usernameFailureMessage(error: unknown): string {
  if (error instanceof UsernameTakenError) return USERNAME_TAKEN_MESSAGE;

  console.error('The username could not be saved', error);

  return USERNAME_SAVE_FAILED_MESSAGE;
}

function UsernameForm({ me }: { me: Me }) {
  const updateLatestMe = useUpdateLatestMe(me);
  const [usernameDraft, setUsernameDraft] = useState(me.username ?? '');
  const [problem, setProblem] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const sendUsername = async (username: string | null) => {
    setProblem(null);
    setIsSending(true);
    try {
      const updatedMe = await updateMe({ username });
      updateLatestMe({ username: updatedMe.username, displayName: updatedMe.displayName });
      setUsernameDraft(updatedMe.username ?? '');
    } catch (error) {
      setProblem(usernameFailureMessage(error));
    } finally {
      setIsSending(false);
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const checkedUsername = Username.safeParse(usernameDraft);
    if (!checkedUsername.success) {
      setProblem(checkedUsername.error.issues[0].message);

      return;
    }

    await sendUsername(checkedUsername.data);
  };

  const clear = () => sendUsername(null);

  return (
    <form aria-label="Username" className="me-username" noValidate onSubmit={save}>
      <label>
        Username
        <input
          value={usernameDraft}
          aria-describedby={USERNAME_HINT_ID}
          onChange={(event) => setUsernameDraft(event.target.value)}
        />
      </label>
      <p id={USERNAME_HINT_ID}>{USERNAME_HINT}</p>
      {problem && <p role="alert" className="me-username-problem">{problem}</p>}
      <button type="submit" disabled={isSending}>Save</button>
      {me.username && <button type="button" disabled={isSending} onClick={clear}>Clear</button>}
    </form>
  );
}

function HandWins({ handBreakdown }: { handBreakdown: MemberProfile['handBreakdown'] }) {
  return (
    <>
      <h3 id={HAND_WINS_HEADING_ID}>Wins by Winning Hand</h3>
      <ul aria-labelledby={HAND_WINS_HEADING_ID}>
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
      <AvatarChanger me={me} />
      <UsernameForm me={me} />
      <MemberStatsLoader key={me.id} memberId={me.id} />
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
