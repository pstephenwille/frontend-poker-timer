import type { Members, Tournament } from '@pstephenwille/poker-timer-contracts';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { editTournamentPath } from '../app-paths';
import { formatDollars, formatOptional, formatWinDate } from '../leaderboard/format';
import { handName } from '../leaderboard/hand-names';
import { MemberAvatar } from '../leaderboard/member-avatar';
import { fetchMembers } from '../tournaments/members-api';
import { fetchTournamentPage } from '../tournaments/tournaments-api';
import { ProblemBanner } from './problem-banner';

const TOURNAMENTS_HEADING_ID = 'admin-tournaments-heading';
const FIRST_PAGE = null;
const SHOW_MORE_FAILED_MESSAGE = "The next Tournaments couldn't be loaded. Try again.";

type AvatarUrlByMemberId = ReadonlyMap<string, string | null>;

type TournamentsState =
  | { status: 'loading' }
  | { status: 'loaded'; tournaments: Tournament[]; nextCursor: string | null; avatarUrlByMemberId: AvatarUrlByMemberId }
  | { status: 'failed' };

const NO_AVATARS: AvatarUrlByMemberId = new Map();

const avatarUrlsOf = (members: Members): AvatarUrlByMemberId =>
  new Map(members.map((member) => [member.id, member.avatarUrl]));

/** Avatars only decorate the rows, so the Tournaments still show, with initials, when the Members can't be loaded. */
async function fetchAvatarUrls(): Promise<AvatarUrlByMemberId> {
  try {
    return avatarUrlsOf(await fetchMembers());
  } catch (error) {
    console.error("The Winners' avatars could not be loaded", error);

    return NO_AVATARS;
  }
}

function TournamentRow({ tournament, avatarUrlByMemberId }: { tournament: Tournament; avatarUrlByMemberId: AvatarUrlByMemberId }) {
  const winner = tournament.participants.find((participant) => participant.id === tournament.winnerId);
  const winnerName = formatOptional(winner?.displayName ?? null);

  return (
    <tr>
      <td>{formatWinDate(tournament.playedOn)}</td>
      <td>
        <span className="admin-tournament-winner">
          <MemberAvatar displayName={winnerName} avatarUrl={avatarUrlByMemberId.get(tournament.winnerId) ?? null} />
          {winnerName}
        </span>
      </td>
      <td>{handName(tournament.winningHand)}</td>
      <td>{formatDollars(tournament.pot)}</td>
      <td>{tournament.participants.length}</td>
      <td><Link to={editTournamentPath(tournament.id)}>Edit</Link></td>
    </tr>
  );
}

function ShowMoreButton({ isLoading, onClick }: { isLoading: boolean; onClick: () => void }) {
  return (
    <button type="button" className="admin-show-more" disabled={isLoading} aria-busy={isLoading} onClick={onClick}>
      {isLoading && <span className="button-spinner" aria-hidden="true" />}
      Show more
    </button>
  );
}

export function TournamentsSection() {
  const [state, setState] = useState<TournamentsState>({ status: 'loading' });
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(function loadFirstPage() {
    let isStillMounted = true;

    Promise.all([fetchTournamentPage(FIRST_PAGE), fetchAvatarUrls()])
      .then(([firstPage, avatarUrlByMemberId]) => {
        if (isStillMounted) {
          setState({ status: 'loaded', tournaments: firstPage.items, nextCursor: firstPage.nextCursor, avatarUrlByMemberId });
        }
      })
      .catch((error: unknown) => {
        console.error('The Tournaments could not be loaded', error);
        if (isStillMounted) setState({ status: 'failed' });
      });

    return () => {
      isStillMounted = false;
    };
  }, []);

  const showMore = async (cursor: string) => {
    setProblem(null);
    setIsLoadingMore(true);
    try {
      const nextPage = await fetchTournamentPage(cursor);
      setState((current) => current.status === 'loaded'
        ? { ...current, tournaments: [...current.tournaments, ...nextPage.items], nextCursor: nextPage.nextCursor }
        : current);
    } catch (error) {
      console.error('The next Tournaments could not be loaded', error);
      setProblem(SHOW_MORE_FAILED_MESSAGE);
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
    <section className="admin-tournaments" aria-labelledby={TOURNAMENTS_HEADING_ID}>
      <h2 id={TOURNAMENTS_HEADING_ID}>Tournaments</h2>
      {problem && <ProblemBanner message={problem} onDismiss={() => setProblem(null)} />}
      {state.status === 'loading' && <p>Loading the Tournaments…</p>}
      {state.status === 'failed' && <p role="alert">The Tournaments couldn't be loaded. Reload the page to try again.</p>}
      {state.status === 'loaded' && state.tournaments.length === 0 && <p>No Tournaments yet</p>}
      {state.status === 'loaded' && state.tournaments.length > 0 && (
        <table className="admin-tournaments-table" aria-labelledby={TOURNAMENTS_HEADING_ID}>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Winner</th>
              <th scope="col">Winning Hand</th>
              <th scope="col">Pot</th>
              <th scope="col">Participants</th>
              <th scope="col" aria-label="Edit" />
            </tr>
          </thead>
          <tbody>
            {state.tournaments.map((tournament) => (
              <TournamentRow key={tournament.id} tournament={tournament} avatarUrlByMemberId={state.avatarUrlByMemberId} />
            ))}
          </tbody>
        </table>
      )}
      {state.status === 'loaded' && state.nextCursor !== null && (
        <ShowMoreButton isLoading={isLoadingMore} onClick={() => showMore(state.nextCursor)} />
      )}
    </section>
  );
}
