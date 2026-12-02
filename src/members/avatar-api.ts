import { Me } from '@pstephenwille/poker-timer-contracts';
import { uploadImage } from '../media/image-upload';
import { parseLeniently } from '../parse-leniently';

const AVATAR_URL = '/api/me/avatar';

/** Only call with an avatar that imageProblem accepted. */
export async function uploadAvatar(avatar: File): Promise<Me> {
  return parseLeniently(Me, await uploadImage(AVATAR_URL, avatar));
}
