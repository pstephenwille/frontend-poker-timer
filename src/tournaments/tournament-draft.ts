import {
  ImageContentType,
  MAX_UPLOAD_BYTES,
  type CreateTournament,
  type HandCategory,
  type Tournament,
  type TournamentDetails,
  type UpdateTournament,
} from '@pstephenwille/poker-timer-contracts';

/** The form's fields as entered, before they are known to make a valid Tournament. */
export interface TournamentDraft {
  participantIds: string[];
  winnerId: string;
  winningHand: HandCategory | '';
  pot: string;
  /** Epoch milliseconds, or NaN while the field is empty. */
  playedOn: number;
  finalHandOpponentIds: string[];
  note: string;
  photo: File | null;
}

const BYTES_PER_MEGABYTE = 1024 * 1024;

/** Checked before saving, because storage would refuse it only after the Tournament is already recorded. */
function photoProblem(photo: File | null): string | null {
  if (!photo) return null;
  if (!ImageContentType.safeParse(photo.type).success) return 'The photo must be a JPEG, PNG, HEIC or WebP image.';
  if (photo.size > MAX_UPLOAD_BYTES) return `The photo must be ${MAX_UPLOAD_BYTES / BYTES_PER_MEGABYTE} MB or smaller.`;

  return null;
}

const optionalFields = ({ finalHandOpponentIds, note }: TournamentDraft) => ({
  ...(finalHandOpponentIds.length > 0 && { finalHandOpponentIds }),
  ...(note.trim() && { note }),
});

const WHOLE_DOLLARS = /^\d+$/;

function playedOnProblem(playedOn: number, now: number): string | null {
  if (Number.isNaN(playedOn)) return 'Enter when the Tournament was played.';
  if (playedOn > now) return "Played on can't be in the future";

  return null;
}

export function draftProblems(draft: TournamentDraft, now: number): string[] {
  const problems = [
    !draft.winnerId && 'Choose the Winner.',
    !draft.winningHand && 'Choose the Winning Hand.',
    !WHOLE_DOLLARS.test(draft.pot) && 'Enter the Pot in whole dollars.',
    playedOnProblem(draft.playedOn, now),
    photoProblem(draft.photo),
  ];

  return problems.filter((problem) => typeof problem === 'string');
}

/** Call only once draftProblems finds none, so every field is known to be filled in. */
export function toCreateTournament(draft: TournamentDraft): CreateTournament {
  if (!draft.winningHand) throw new Error('toCreateTournament needs a draft with no problems, but it has no Winning Hand');

  return {
    playedOn: draft.playedOn,
    participantIds: draft.participantIds,
    winnerId: draft.winnerId,
    winningHand: draft.winningHand,
    pot: Number(draft.pot),
    ...optionalFields(draft),
  };
}

export function draftOf(tournament: Tournament): TournamentDraft {
  return {
    participantIds: tournament.participants.map((participant) => participant.id),
    winnerId: tournament.winnerId,
    winningHand: tournament.winningHand,
    pot: String(tournament.pot),
    playedOn: tournament.playedOn,
    finalHandOpponentIds: tournament.finalHandOpponentIds,
    note: tournament.note ?? '',
    photo: null,
  };
}

function toTournamentDetails(draft: TournamentDraft): TournamentDetails {
  return {
    ...toCreateTournament(draft),
    finalHandOpponentIds: draft.finalHandOpponentIds,
    note: draft.note.trim() ? draft.note : null,
  };
}

/** Participants and Final Hand Opponents are sets, so checking them in another order changes nothing. */
const haveSameIds = (storedIds: string[], editedIds: string[]) =>
  storedIds.length === editedIds.length && storedIds.every((id) => editedIds.includes(id));

/** Call only once draftProblems finds none in the edited draft. Only what changed is sent, as Decision 69 asks. */
export function changedFields(original: TournamentDraft, edited: TournamentDraft): UpdateTournament {
  const before = toTournamentDetails(original);
  const after = toTournamentDetails(edited);

  return {
    ...(after.playedOn !== before.playedOn && { playedOn: after.playedOn }),
    ...(!haveSameIds(before.participantIds, after.participantIds) && { participantIds: after.participantIds }),
    ...(after.winnerId !== before.winnerId && { winnerId: after.winnerId }),
    ...(after.winningHand !== before.winningHand && { winningHand: after.winningHand }),
    ...(after.pot !== before.pot && { pot: after.pot }),
    ...(!haveSameIds(before.finalHandOpponentIds, after.finalHandOpponentIds) && { finalHandOpponentIds: after.finalHandOpponentIds }),
    ...(after.note !== before.note && { note: after.note }),
  };
}
