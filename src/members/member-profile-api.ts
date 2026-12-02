import { MemberProfile } from '@pstephenwille/poker-timer-contracts';

const memberProfileUrl = (memberId: string) => `/api/members/${memberId}`;

export async function fetchMemberProfile(memberId: string): Promise<MemberProfile> {
  const url = memberProfileUrl(memberId);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`GET ${url} answered ${response.status}`);
  }

  return MemberProfile.parse(await response.json());
}
