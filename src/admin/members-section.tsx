import type { MemberSummary } from '@pstephenwille/poker-timer-contracts';
import { useEffect, useState } from 'react';
import { MemberAvatar } from '../leaderboard/member-avatar';
import { useRecheckMe } from '../members/current-member';
import { fetchMembers } from '../tournaments/members-api';
import { MemberActionRefusedError, sendMemberAction, type MemberAction } from './member-actions-api';
import { ProblemBanner } from './problem-banner';

const MEMBERS_HEADING_ID = 'admin-members-heading';
const ACTION_FAILED_MESSAGE = "That didn't work. Try again.";

function actionFailureMessage(error: unknown): string {
  if (error instanceof MemberActionRefusedError) return error.message;

  console.error('The Member action failed', error);

  return ACTION_FAILED_MESSAGE;
}

type MembersState =
  | { status: 'loading' }
  | { status: 'loaded'; members: MemberSummary[] }
  | { status: 'failed' };

type MemberRowProps = {
  member: MemberSummary;
  isOwnRow: boolean;
  sendingAction: MemberAction | undefined;
  onAction: (action: MemberAction, member: MemberSummary) => void;
};

type MemberActionButtonProps = {
  action: MemberAction;
  label: string;
  sendingAction: MemberAction | undefined;
  onPress: (action: MemberAction) => void;
};

function MemberActionButton({ action, label, sendingAction, onPress }: MemberActionButtonProps) {
  const isSendingThis = sendingAction === action;

  return (
    <button type="button" disabled={sendingAction !== undefined} aria-busy={isSendingThis} onClick={() => onPress(action)}>
      {isSendingThis && <span className="button-spinner" aria-hidden="true" />}
      {label}
    </button>
  );
}

function MemberRow({ member, isOwnRow, sendingAction, onAction }: MemberRowProps) {
  const adminAction: MemberAction = member.isAdmin ? 'revoke-admin' : 'grant-admin';
  const adminLabel = member.isAdmin ? 'Remove Admin' : 'Make Admin';
  const activationAction: MemberAction = member.active ? 'deactivate' : 'reactivate';
  const activationLabel = member.active ? 'Deactivate' : 'Reactivate';
  const pressAction = (action: MemberAction) => onAction(action, member);

  return (
    <li className="admin-member" aria-label={member.displayName}>
      <MemberAvatar displayName={member.displayName} avatarUrl={member.avatarUrl} />
      <span className="admin-member-name">
        {member.displayName}
        {member.username && <span className="admin-member-username">@{member.username}</span>}
      </span>
      {member.isAdmin && <span className="member-badge">Admin</span>}
      {!member.active && <span className="member-badge">Deactivated</span>}
      {!isOwnRow && (
        <>
          <MemberActionButton action={adminAction} label={adminLabel} sendingAction={sendingAction} onPress={pressAction} />
          <MemberActionButton action={activationAction} label={activationLabel} sendingAction={sendingAction} onPress={pressAction} />
        </>
      )}
    </li>
  );
}

export function MembersSection({ ownMemberId }: { ownMemberId: string }) {
  const [state, setState] = useState<MembersState>({ status: 'loading' });
  const [sendingActionByMemberId, setSendingActionByMemberId] = useState<ReadonlyMap<string, MemberAction>>(new Map());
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

  const markSending = (memberId: string, action: MemberAction) => {
    setSendingActionByMemberId((current) => new Map(current).set(memberId, action));
  };

  const markSent = (memberId: string) => {
    setSendingActionByMemberId((current) => {
      const next = new Map(current);
      next.delete(memberId);

      return next;
    });
  };

  const act = async (action: MemberAction, member: MemberSummary) => {
    setProblem(null);
    markSending(member.id, action);
    try {
      replaceMember(await sendMemberAction(action, member.id));
    } catch (error) {
      if (error instanceof MemberActionRefusedError && error.isAdminOnly) await recheckMe();
      setProblem(actionFailureMessage(error));
    } finally {
      markSent(member.id);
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
              sendingAction={sendingActionByMemberId.get(member.id)}
              onAction={act}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
