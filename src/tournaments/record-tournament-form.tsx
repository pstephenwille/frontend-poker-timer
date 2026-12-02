import { ImageContentType, type MemberSummary } from '@pstephenwille/poker-timer-contracts';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { LEADERBOARD_PATH } from '../app-paths';
import { highlightNewWinner } from '../leaderboard/new-winner-highlight';
import { initialPlayedOn } from './played-on';
import { draftProblems, toCreateTournament } from './tournament-draft';
import { Problems, TournamentFields } from './tournament-fields';
import { useTournamentDraft } from './use-tournament-draft';
import { uploadTournamentPhoto } from './photo-api';
import { recordTournament, TournamentRefusedError } from './tournaments-api';
import { useActiveMembers } from './use-active-members';

const MEMBERS_FAILED_MESSAGE = "The Members couldn't be loaded. Reload the page to try again.";
const SAVE_FAILED_MESSAGE = "The Tournament couldn't be recorded. Try again.";
const PHOTO_FAILED_MESSAGE = "Tournament recorded. The photo didn't upload.";
const ACCEPTED_PHOTO_TYPES = ImageContentType.options.join(',');

/** Once the Tournament is recorded its id is kept, so a retried photo goes to it rather than recording it again. */
type SavePhase =
  | { status: 'editing' }
  | { status: 'saving' }
  | { status: 'photoFailed'; tournamentId: string }
  | { status: 'retryingPhoto'; tournamentId: string };

function PhotoRetry({ isRetrying, onTryAgain, onSkip }: {
  isRetrying: boolean;
  onTryAgain: () => void;
  onSkip: () => void;
}) {
  return (
    <div className="photo-retry">
      {!isRetrying && <p role="alert">{PHOTO_FAILED_MESSAGE}</p>}
      <button type="button" disabled={isRetrying} onClick={onTryAgain}>Try again</button>
      <button type="button" disabled={isRetrying} onClick={onSkip}>Skip photo</button>
    </div>
  );
}

function FormActions({ phase, onRetryPhoto, onSkipPhoto }: {
  phase: SavePhase;
  onRetryPhoto: (tournamentId: string) => void;
  onSkipPhoto: () => void;
}) {
  if (phase.status === 'editing' || phase.status === 'saving') {
    return <button type="submit" disabled={phase.status === 'saving'}>Save</button>;
  }

  return (
    <PhotoRetry
      isRetrying={phase.status === 'retryingPhoto'}
      onTryAgain={() => onRetryPhoto(phase.tournamentId)}
      onSkip={onSkipPhoto}
    />
  );
}

function saveFailureMessage(error: unknown): string {
  if (error instanceof TournamentRefusedError) return error.message;

  console.error('The Tournament could not be recorded', error);

  return SAVE_FAILED_MESSAGE;
}

function RecordTournamentFields({ members, refreshFailed, onRefreshMembers }: {
  members: MemberSummary[];
  refreshFailed: boolean;
  onRefreshMembers: () => void;
}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editor = useTournamentDraft({
    participantIds: [],
    winnerId: '',
    winningHand: '',
    pot: '',
    playedOn: initialPlayedOn(searchParams.get('playedOn')),
    finalHandOpponentIds: [],
    note: '',
    photo: null,
  });
  const { draft, updateDraft, keepOnlyListedMembers } = editor;
  const [problems, setProblems] = useState<string[]>([]);
  const [phase, setPhase] = useState<SavePhase>({ status: 'editing' });

  const isEditing = phase.status === 'editing';

  useEffect(function dropMembersDeactivatedWhileEditing() {
    if (isEditing) keepOnlyListedMembers(members.map((member) => member.id));
  }, [isEditing, members, keepOnlyListedMembers]);

  const showLeaderboard = () => navigate(LEADERBOARD_PATH, { state: highlightNewWinner(draft.winnerId) });

  const attachPhoto = async (tournamentId: string) => {
    if (!draft.photo) return showLeaderboard();

    try {
      await uploadTournamentPhoto(tournamentId, draft.photo);
      showLeaderboard();
    } catch (error) {
      console.error('The photo could not be uploaded', error);
      setPhase({ status: 'photoFailed', tournamentId });
    }
  };

  const retryPhoto = (tournamentId: string) => {
    setPhase({ status: 'retryingPhoto', tournamentId });
    attachPhoto(tournamentId);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const draftIssues = draftProblems(draft, Date.now());
    setProblems(draftIssues);
    if (draftIssues.length > 0) return;

    setPhase({ status: 'saving' });
    const tournament = await recordTournament(toCreateTournament(draft)).catch((error: unknown) => {
      setProblems([saveFailureMessage(error)]);
      setPhase({ status: 'editing' });

      return null;
    });
    if (tournament) await attachPhoto(tournament.id);
  };

  return (
    <form aria-label="Record a Tournament" className="record-tournament-form" noValidate onSubmit={save}>
      <TournamentFields
        editor={editor}
        members={members}
        isLocked={phase.status !== 'editing'}
        refreshFailed={refreshFailed}
        onRefreshMembers={onRefreshMembers}
      >
        <label>
          Photo (optional)
          <input
            type="file"
            accept={ACCEPTED_PHOTO_TYPES}
            onChange={(event) => updateDraft({ photo: event.target.files?.[0] ?? null })}
          />
        </label>
      </TournamentFields>
      <Problems messages={problems} />
      <FormActions phase={phase} onRetryPhoto={retryPhoto} onSkipPhoto={showLeaderboard} />
    </form>
  );
}

/** Members are fetched before the fields appear, so a Participant can't be missing from a half-loaded list. */
export function RecordTournamentForm() {
  const activeMembers = useActiveMembers();

  if (activeMembers.status === 'loading') return <p>Loading the Members…</p>;
  if (activeMembers.status === 'failed') return <p role="alert">{MEMBERS_FAILED_MESSAGE}</p>;

  return (
    <RecordTournamentFields
      members={activeMembers.members}
      refreshFailed={activeMembers.refreshFailed}
      onRefreshMembers={activeMembers.refresh}
    />
  );
}
