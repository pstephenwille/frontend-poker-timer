import { Me } from '@pstephenwille/poker-timer-contracts';
import { uploadImage } from '../media/image-upload';
import { parseLeniently } from '../parse-leniently';

const AVATAR_URL = '/api/me/avatar';

/** Only call with an avatar that imageProblem accepted. */
export async function uploadAvatar(avatar: File): Promise<Me> {
  return parseLeniently(Me, await uploadImage(AVATAR_URL, avatar));
}

/** The backend answers 204 with no body, so the Google avatar's URL has to come from GET /api/me afterwards. */
export async function removeAvatar(): Promise<void> {
  const response = await fetch(AVATAR_URL, { method: 'DELETE' });
  if (!response.ok) throw new Error(`DELETE ${AVATAR_URL} answered ${response.status}`);
}
