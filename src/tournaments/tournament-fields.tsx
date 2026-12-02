import {
  HAND_CATEGORIES,
  HandCategory,
  MAX_NOTE_LENGTH,
  type TournamentParticipant,
} from '@pstephenwille/poker-timer-contracts';
import type { ReactNode } from 'react';
import { handName } from '../leaderboard/hand-names';
import { RegisterQrCode } from '../members/register-qr-code';
import { fromLocalDateTimeInput, toLocalDateTimeInput } from './played-on';
import type { TournamentDraftEditor } from './use-tournament-draft';

const MEMBERS_REFRESH_FAILED_MESSAGE = "The Members couldn't be refreshed. Try Refresh again.";
const GUESTS_CANT_BE_RECORDED = "Players without an account can't be recorded. A new player can scan the code to register on their own phone.";
const HANDS_STRONGEST_FIRST = [...HAND_CATEGORIES].reverse();

/** Only the id and name are needed, so a deactivated Participant known only from the Tournament can be offered too. */
export type MemberChoice = TournamentParticipant;

function MemberChoices({ legend, members, checkedIds, lockedIds = [], onToggle }: {
  legend: string;
  members: MemberChoice[];
  checkedIds: string[];
  lockedIds?: string[];
  onToggle: (memberId: string) => void;
}) {
  return (
    <fieldset className="member-choices">
      <legend>{legend}</legend>
      {members.map((member) => (
        <label key={member.id}>
          <input
            type="checkbox"
            checked={checkedIds.includes(member.id)}
            disabled={lockedIds.includes(member.id)}
            onChange={() => onToggle(member.id)}
          />
          {member.displayName}
        </label>
      ))}
    </fieldset>
  );
}

export function Problems({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null;

  return (
    <ul role="alert" className="record-tournament-problems">
      {messages.map((message) => <li key={message}>{message}</li>)}
    </ul>
  );
}

function ParticipantListHelp({ refreshFailed, onRefresh }: { refreshFailed: boolean; onRefresh: () => void }) {
  return (
    <div className="participant-list-help">
      <p>{GUESTS_CANT_BE_RECORDED}</p>
      <button type="button" onClick={onRefresh}>Refresh</button>
      {refreshFailed && <p role="status">{MEMBERS_REFRESH_FAILED_MESSAGE}</p>}
      <RegisterQrCode />
    </div>
  );
}

/** The fields recording and editing share, so both follow one set of rules (Decision 69); children go after the Note. */
export function TournamentFields({ editor, members, isLocked, refreshFailed, onRefreshMembers, children }: {
  editor: TournamentDraftEditor;
  members: MemberChoice[];
  isLocked: boolean;
  refreshFailed: boolean;
  onRefreshMembers: () => void;
  children?: ReactNode;
}) {
  const { draft, updateDraft, toggleParticipant, chooseWinner, toggleOpponent } = editor;
  const opponentCandidates = members.filter((member) => member.id !== draft.winnerId);
  const lockedParticipantIds = [draft.winnerId, ...draft.finalHandOpponentIds];

  return (
    <fieldset className="record-tournament-fields" disabled={isLocked}>
      <MemberChoices
        legend="Participants"
        members={members}
        checkedIds={draft.participantIds}
        lockedIds={lockedParticipantIds}
        onToggle={toggleParticipant}
      />
      <ParticipantListHelp refreshFailed={refreshFailed} onRefresh={onRefreshMembers} />
      <label>
        Winner
        <select value={draft.winnerId} onChange={(event) => chooseWinner(event.target.value)}>
          <option value="">Choose the Winner</option>
          {members.map((member) => <option key={member.id} value={member.id}>{member.displayName}</option>)}
        </select>
      </label>
      <label>
        Winning Hand
        <select
          value={draft.winningHand}
          onChange={(event) => updateDraft({ winningHand: HandCategory.safeParse(event.target.value).data ?? '' })}
        >
          <option value="">Choose the Winning Hand</option>
          {HANDS_STRONGEST_FIRST.map((hand) => <option key={hand} value={hand}>{handName(hand)}</option>)}
        </select>
      </label>
      <label>
        Pot ($)
        <input
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          value={draft.pot}
          onChange={(event) => updateDraft({ pot: event.target.value })}
        />
      </label>
      <label>
        Played on
        <input
          type="datetime-local"
          value={toLocalDateTimeInput(draft.playedOn)}
          onChange={(event) => updateDraft({ playedOn: fromLocalDateTimeInput(event.target.value) })}
        />
      </label>
      <MemberChoices
        legend="Final Hand Opponents (optional)"
        members={opponentCandidates}
        checkedIds={draft.finalHandOpponentIds}
        onToggle={toggleOpponent}
      />
      <label>
        Note (optional)
        <textarea
          maxLength={MAX_NOTE_LENGTH}
          value={draft.note}
          onChange={(event) => updateDraft({ note: event.target.value })}
        />
      </label>
      {children}
    </fieldset>
  );
}
