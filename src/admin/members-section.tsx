import type { MemberSummary } from '@pstephenwille/poker-timer-contracts';
import { useEffect, useState } from 'react';
import { MemberAvatar } from '../leaderboard/member-avatar';
import { useRecheckMe } from '../members/current-member';
import { fetchMembers } from '../tournaments/members-api';
import { MemberActionRefusedError, sendMemberAction, type MemberAction } from './member-actions-api';

const MEMBERS_HEADING_ID = 'admin-members-heading';
const ACTION_FAILED_MESSAGE = "That didn't work. Try again.";

function actionFailureMessage(error: unknown): string {
  if (error instanceof MemberActionRefusedError) return error.message;

  console.error('The Member action failed', error);

  return ACTION_FAILED_MESSAGE;
}

function ProblemBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div className="admin-problem" role="alert">
      <p>{message}</p>
      <button type="button" onClick={onDismiss}>Dismiss</button>
    </div>
  );
}

type MembersState =
  | { status: 'loading' }
  | { status: 'loaded'; members: MemberSummary[] }
  | { status: 'failed' };

type MemberRowProps = {
  member: MemberSummary;
  isOwnRow: boolean;
  isSending: boolean;
  onAction: (action: MemberAction, member: MemberSummary) => void;
};

function MemberRow({ member, isOwnRow, isSending, onAction }: MemberRowProps) {
  const activationAction: MemberAction = member.active ? 'deactivate' : 'reactivate';
  const activationLabel = member.active ? 'Deactivate' : 'Reactivate';

  return (
    <li className="admin-member" aria-label={member.displayName}>
      <MemberAvatar displayName={member.displayName} avatarUrl={member.avatarUrl} />
      <span className="admin-member-name">{member.displayName}</span>
      {!member.active && <span className="member-badge">Deactivated</span>}
      {!isOwnRow && (
        <button type="button" disabled={isSending} aria-busy={isSending} onClick={() => onAction(activationAction, member)}>
          {isSending && <span className="button-spinner" aria-hidden="true" />}
          {activationLabel}
        </button>
      )}
    </li>
  );
}

export function MembersSection({ ownMemberId }: { ownMemberId: string }) {
  const [state, setState] = useState<MembersState>({ status: 'loading' });
  const [sendingMemberIds, setSendingMemberIds] = useState<ReadonlySet<string>>(new Set());
  const [problem, setProblem] = useState<string | null>(null);
  const recheckMe = useRecheckMe();

  useEffect(function loadMembers() {
    let isStillMounted = true;

    fetchMembers()
      .then((members) => {
        if (isStillMounted) setState({ status: 'loaded', members });
      })
      .catch((error: unknown) => {
        console.error('The Members could not be loaded', error);
        if (isStillMounted) setState({ status: 'failed' });
      });

    return () => {
      isStillMounted = false;
    };
  }, []);

  const replaceMember = (updatedMember: MemberSummary) => {
    setState((current) => current.status === 'loaded'
      ? { ...current, members: current.members.map((member) => member.id === updatedMember.id ? updatedMember : member) }
      : current);
  };

  const markSending = (memberId: string, isSending: boolean) => {
    setSendingMemberIds((current) => {
      const next = new Set(current);
      if (isSending) next.add(memberId);
      else next.delete(memberId);

      return next;
    });
  };

  const act = async (action: MemberAction, member: MemberSummary) => {
    setProblem(null);
    markSending(member.id, true);
    try {
      replaceMember(await sendMemberAction(action, member.id));
    } catch (error) {
      if (error instanceof MemberActionRefusedError && error.isAdminOnly) {
        await recheckMe();

        return;
      }
      setProblem(actionFailureMessage(error));
    } finally {
      markSending(member.id, false);
    }
  };

  return (
    <section className="admin-members" aria-labelledby={MEMBERS_HEADING_ID}>
      <h2 id={MEMBERS_HEADING_ID}>Members</h2>
      {problem && <ProblemBanner message={problem} onDismiss={() => setProblem(null)} />}
      {state.status === 'loading' && <p>Loading the Members…</p>}
      {state.status === 'failed' && <p role="alert">The Members couldn't be loaded. Reload the page to try again.</p>}
      {state.status === 'loaded' && (
        <ul aria-labelledby={MEMBERS_HEADING_ID}>
          {state.members.map((member) => (
            <MemberRow
              key={member.id}
              member={member}
              isOwnRow={member.id === ownMemberId}
              isSending={sendingMemberIds.has(member.id)}
              onAction={act}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
