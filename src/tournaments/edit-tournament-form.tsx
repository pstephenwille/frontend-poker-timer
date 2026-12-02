import type { MemberSummary, Photo, Tournament } from '@pstephenwille/poker-timer-contracts';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ADMIN_PATH } from '../app-paths';
import { ACCEPTED_IMAGE_TYPES } from '../media/image-upload';
import { changedFields, draftOf, draftProblems } from './tournament-draft';
import { Problems, TournamentFields, type MemberChoice } from './tournament-fields';
import { useTournamentDraft } from './use-tournament-draft';
import { removeTournamentPhoto, uploadTournamentPhoto } from './photo-api';
import { fetchTournament, TournamentNotFoundError, TournamentRefusedError, updateTournament } from './tournaments-api';
import { useActiveMembers } from './use-active-members';

const LOAD_FAILED_MESSAGE = "The Tournament couldn't be loaded. Reload the page to try again.";
const NOT_FOUND_MESSAGE = 'There is no such Tournament.';
const SAVE_FAILED_MESSAGE = "The Tournament couldn't be saved. Try again.";
const PHOTO_FAILED_MESSAGE = "The photo couldn't be saved. Try again.";
const PHOTO_FAILED_AFTER_CHANGES_MESSAGE = "The other changes were saved, but the photo wasn't. Try again.";

type TournamentState =
  | { status: 'loading' }
  | { status: 'loaded'; tournament: Tournament }
  | { status: 'notFound' }
  | { status: 'failed' };

function useTournament(tournamentId: string): TournamentState {
  const [state, setState] = useState<TournamentState>({ status: 'loading' });

  useEffect(function loadTournament() {
    let isStillMounted = true;

    fetchTournament(tournamentId)
      .then((tournament) => {
        if (isStillMounted) setState({ status: 'loaded', tournament });
      })
      .catch((error: unknown) => {
        if (!isStillMounted) return;
        if (error instanceof TournamentNotFoundError) return setState({ status: 'notFound' });
        console.error('The Tournament could not be loaded', error);
        setState({ status: 'failed' });
      });

    return () => {
      isStillMounted = false;
    };
  }, [tournamentId]);

  return state;
}

/** A Participant deactivated since is still offered, checked, so saving never drops them (Decision 69). */
function membersToOffer(activeMembers: MemberSummary[], tournament: Tournament): MemberChoice[] {
  const activeIds = new Set(activeMembers.map((member) => member.id));
  const deactivatedParticipants = tournament.participants.filter((participant) => !activeIds.has(participant.id));

  return [...activeMembers, ...deactivatedParticipants];
}

function saveFailureMessage(error: unknown): string {
  if (error instanceof TournamentRefusedError) return error.message;

  console.error('The Tournament could not be saved', error);

  return SAVE_FAILED_MESSAGE;
}

function StoredPhoto({ photo }: { photo: Photo }) {
  if (photo.status === 'processing') return <p>The photo is still processing.</p>;

  return <img src={photo.url} alt="The Tournament's photo" />;
}

/**
 * A photo chosen replaces the stored one, so choosing one after Remove photo needs no removal. Remove photo also
 * clears a photo chosen, by remounting the file input, so the field never shows a file that won't be uploaded.
 */
function PhotoField({ storedPhoto, isRemoved, photoInputGeneration, onChoose, onRemove, onKeep }: {
  storedPhoto: Photo | null;
  isRemoved: boolean;
  photoInputGeneration: number;
  onChoose: (photo: File | null) => void;
  onRemove: () => void;
  onKeep: () => void;
}) {
  const shownPhoto = isRemoved ? null : storedPhoto;

  return (
    <div className="edit-tournament-photo">
      {shownPhoto ? <StoredPhoto photo={shownPhoto} /> : <p>No photo</p>}
      <label>
        {shownPhoto ? 'Replace photo' : 'Photo (optional)'}
        <input
          key={photoInputGeneration}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES}
          onChange={(event) => onChoose(event.target.files?.[0] ?? null)}
        />
      </label>
      {shownPhoto && <button type="button" onClick={onRemove}>Remove photo</button>}
      {storedPhoto && isRemoved && <button type="button" onClick={onKeep}>Keep photo</button>}
    </div>
  );
}

function EditTournamentFields({ tournament, members, refreshFailed, onRefreshMembers }: {
  tournament: Tournament;
  members: MemberChoice[];
  refreshFailed: boolean;
  onRefreshMembers: () => void;
}) {
  const navigate = useNavigate();
  const [originalDraft] = useState(() => draftOf(tournament));
  const editor = useTournamentDraft(originalDraft);
  const [problems, setProblems] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isPhotoRemoved, setIsPhotoRemoved] = useState(false);
  const [photoInputGeneration, setPhotoInputGeneration] = useState(0);

  const returnToAdmin = () => navigate(ADMIN_PATH);

  const removePhoto = () => {
    setIsPhotoRemoved(true);
    editor.updateDraft({ photo: null });
    setPhotoInputGeneration((previousField) => previousField + 1);
  };

  const savePhoto = async (photo: File | null) => {
    if (photo) return uploadTournamentPhoto(tournament.id, photo);
    if (isPhotoRemoved) return removeTournamentPhoto(tournament.id);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const draftIssues = draftProblems(editor.draft, Date.now());
    setProblems(draftIssues);
    if (draftIssues.length > 0) return;

    const changes = changedFields(originalDraft, editor.draft);
    const hasFieldChanges = Object.keys(changes).length > 0;
    const { photo } = editor.draft;
    if (!hasFieldChanges && !photo && !isPhotoRemoved) return returnToAdmin();

    setIsSaving(true);
    try {
      if (hasFieldChanges) await updateTournament(tournament.id, changes);
    } catch (error) {
      setProblems([saveFailureMessage(error)]);
      setIsSaving(false);

      return;
    }
    try {
      await savePhoto(photo);
      returnToAdmin();
    } catch (error) {
      console.error('The photo could not be saved', error);
      setProblems([hasFieldChanges ? PHOTO_FAILED_AFTER_CHANGES_MESSAGE : PHOTO_FAILED_MESSAGE]);
      setIsSaving(false);
    }
  };

  return (
    <form aria-label="Edit a Tournament" className="record-tournament-form" noValidate onSubmit={save}>
      <TournamentFields
        editor={editor}
        members={members}
        isLocked={isSaving}
        refreshFailed={refreshFailed}
        onRefreshMembers={onRefreshMembers}
      >
        <PhotoField
          storedPhoto={tournament.photo}
          isRemoved={isPhotoRemoved}
          photoInputGeneration={photoInputGeneration}
          onChoose={(photo) => editor.updateDraft({ photo })}
          onRemove={removePhoto}
          onKeep={() => setIsPhotoRemoved(false)}
        />
      </TournamentFields>
      <Problems messages={problems} />
      <div className="edit-tournament-actions">
        <button type="submit" disabled={isSaving}>Save</button>
        <button type="button" disabled={isSaving} onClick={returnToAdmin}>Cancel</button>
      </div>
    </form>
  );
}

/** The Tournament and the Members are both fetched before the fields appear, so nothing is filled in half-loaded. */
export function EditTournamentForm({ tournamentId }: { tournamentId: string }) {
  const tournamentState = useTournament(tournamentId);
  const activeMembers = useActiveMembers();

  if (tournamentState.status === 'notFound') {
    return <p role="alert">{NOT_FOUND_MESSAGE} <Link to={ADMIN_PATH}>Back to Admin</Link></p>;
  }
  if (tournamentState.status === 'failed' || activeMembers.status === 'failed') {
    return <p role="alert">{LOAD_FAILED_MESSAGE}</p>;
  }
  if (tournamentState.status === 'loading' || activeMembers.status === 'loading') return <p>Loading the Tournament…</p>;

  return (
    <EditTournamentFields
      tournament={tournamentState.tournament}
      members={membersToOffer(activeMembers.members, tournamentState.tournament)}
      refreshFailed={activeMembers.refreshFailed}
      onRefreshMembers={activeMembers.refresh}
    />
  );
}
