import { MemberProfile } from '@pstephenwille/poker-timer-contracts';
import { parseLeniently } from '../parse-leniently';
import { MEMBERS_URL } from '../tournaments/members-api';

const memberProfileUrl = (memberId: string) => `${MEMBERS_URL}/${memberId}`;

export async function fetchMemberProfile(memberId: string): Promise<MemberProfile> {
  const url = memberProfileUrl(memberId);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`GET ${url} answered ${response.status}`);
  }

  return parseLeniently(MemberProfile, await response.json());
}
