import { Me, type UpdateMe } from '@pstephenwille/poker-timer-contracts';
import { parseLeniently } from '../parse-leniently';

const ME_URL = '/api/me';
const UNAUTHORIZED = 401;
const CONFLICT = 409;

/** Another Member holds the username, in some letter case. */
export class UsernameTakenError extends Error {}

/** Resolves to null when nobody is signed in: the backend answers 401 without a valid session. */
export async function fetchMe(): Promise<Me | null> {
  const response = await fetch(ME_URL);
  if (response.status === UNAUTHORIZED) return null;
  if (!response.ok) {
    throw new Error(`GET ${ME_URL} answered ${response.status}`);
  }

  return parseLeniently(Me, await response.json());
}

export async function updateMe(update: UpdateMe): Promise<Me> {
  const response = await fetch(ME_URL, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(update),
  });
  if (response.status === CONFLICT) throw new UsernameTakenError(`PATCH ${ME_URL} answered ${response.status}`);
  if (!response.ok) {
    throw new Error(`PATCH ${ME_URL} answered ${response.status}`);
  }

  return parseLeniently(Me, await response.json());
}
