import { Me } from '@pstephenwille/poker-timer-contracts';
import { uploadImage } from '../media/image-upload';
import { parseLeniently } from '../parse-leniently';
import { fetchMe } from './me-api';

const AVATAR_URL = '/api/me/avatar';

/** Only call with an avatar that imageProblem accepted. */
export async function uploadAvatar(avatar: File): Promise<Me> {
  return parseLeniently(Me, await uploadImage(AVATAR_URL, avatar));
}

/** The backend answers 204 with no body, so the Google avatar's URL comes from GET /api/me afterwards. */
export async function removeAvatar(): Promise<Me> {
  const response = await fetch(AVATAR_URL, { method: 'DELETE' });
  if (!response.ok) throw new Error(`DELETE ${AVATAR_URL} answered ${response.status}`);

  const meWithGoogleAvatar = await fetchMe();
  if (!meWithGoogleAvatar) throw new Error(`GET /api/me answered 401 after DELETE ${AVATAR_URL}`);

  return meWithGoogleAvatar;
}
