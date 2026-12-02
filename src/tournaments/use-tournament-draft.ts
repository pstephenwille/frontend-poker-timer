import { useCallback, useState } from 'react';
import type { TournamentDraft } from './tournament-draft';

const withoutId = (ids: string[], idToRemove: string) => ids.filter((id) => id !== idToRemove);
const withId = (ids: string[], idToAdd: string) => (ids.includes(idToAdd) ? ids : [...ids, idToAdd]);

export interface TournamentDraftEditor {
  draft: TournamentDraft;
  updateDraft: (changes: Partial<TournamentDraft>) => void;
  toggleParticipant: (memberId: string) => void;
  chooseWinner: (winnerId: string) => void;
  toggleOpponent: (memberId: string) => void;
  keepOnlyListedMembers: (listedMemberIds: string[]) => void;
}

/**
 * The Winner and Final Hand Opponents are always Participants, so choosing them checks them as Participants too.
 * A Member no longer listed is dropped from all three, since the backend refuses a deactivated one.
 */
export function useTournamentDraft(initialDraft: TournamentDraft): TournamentDraftEditor {
  const [draft, setDraft] = useState<TournamentDraft>(initialDraft);

  const updateDraft = (changes: Partial<TournamentDraft>) => setDraft((current) => ({ ...current, ...changes }));

  const toggleParticipant = (memberId: string) => setDraft((current) => {
    const isUnchecking = current.participantIds.includes(memberId);
    const participantIds = isUnchecking ? withoutId(current.participantIds, memberId) : [...current.participantIds, memberId];

    return { ...current, participantIds };
  });

  const chooseWinner = (winnerId: string) => setDraft((current) => ({
    ...current,
    winnerId,
    participantIds: winnerId ? withId(current.participantIds, winnerId) : current.participantIds,
    finalHandOpponentIds: withoutId(current.finalHandOpponentIds, winnerId),
  }));

  const toggleOpponent = (memberId: string) => setDraft((current) => {
    const isUnmarking = current.finalHandOpponentIds.includes(memberId);
    if (isUnmarking) return { ...current, finalHandOpponentIds: withoutId(current.finalHandOpponentIds, memberId) };

    return {
      ...current,
      participantIds: withId(current.participantIds, memberId),
      finalHandOpponentIds: [...current.finalHandOpponentIds, memberId],
    };
  });

  const keepOnlyListedMembers = useCallback((listedMemberIds: string[]) => setDraft((current) => {
    const isListed = (memberId: string) => listedMemberIds.includes(memberId);
    const draftMemberIds = [current.winnerId, ...current.participantIds, ...current.finalHandOpponentIds];
    const isEveryoneListed = draftMemberIds.every((memberId) => !memberId || isListed(memberId));
    if (isEveryoneListed) return current;

    return {
      ...current,
      participantIds: current.participantIds.filter(isListed),
      winnerId: isListed(current.winnerId) ? current.winnerId : '',
      finalHandOpponentIds: current.finalHandOpponentIds.filter(isListed),
    };
  }), []);

  return { draft, updateDraft, toggleParticipant, chooseWinner, toggleOpponent, keepOnlyListedMembers };
}

