import { ErrorEnvelope, MemberSummary } from '@pstephenwille/poker-timer-contracts';
import { parseLeniently, safeParseLeniently } from '../parse-leniently';

export type MemberAction = 'deactivate' | 'reactivate' | 'grant-admin' | 'revoke-admin';

const ADMIN_ONLY_CODE = 'admin_only';

const memberActionUrl = (action: MemberAction, memberId: string) => `/api/admin/users/${memberId}/${action}`;

/** The backend refused the action and said why, in words meant for the Admin. */
export class MemberActionRefusedError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }

  get isAdminOnly() {
    return this.code === ADMIN_ONLY_CODE;
  }
}

export async function sendMemberAction(action: MemberAction, memberId: string): Promise<MemberSummary> {
  const url = memberActionUrl(action, memberId);
  const response = await fetch(url, { method: 'POST' });
  if (!response.ok) {
    const envelope = safeParseLeniently(ErrorEnvelope, await response.json().catch(() => null));
    if (envelope.success) throw new MemberActionRefusedError(envelope.data.error.code, envelope.data.error.message);
    throw new Error(`POST ${url} answered ${response.status}`);
  }

  return parseLeniently(MemberSummary, await response.json());
}
