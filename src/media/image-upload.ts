import { ImageContentType, MAX_UPLOAD_BYTES, UploadGrant } from '@pstephenwille/poker-timer-contracts';
import { parseLeniently } from '../parse-leniently';

const BYTES_PER_MEGABYTE = 1024 * 1024;
const JSON_HEADERS = { 'Content-Type': 'application/json' };

export const ACCEPTED_IMAGE_TYPES = ImageContentType.options.join(',');

/**
 * Checked before uploading, because storage refuses only once the upload is posted, and a Tournament photo
 * would by then belong to a Tournament already recorded.
 */
export function imageProblem(image: File, imageName: string): string | null {
  if (!ImageContentType.safeParse(image.type).success) return `The ${imageName} must be a JPEG, PNG, HEIC or WebP image.`;
  if (image.size > MAX_UPLOAD_BYTES) return `The ${imageName} must be ${MAX_UPLOAD_BYTES / BYTES_PER_MEGABYTE} MB or smaller.`;

  return null;
}

async function postJson(url: string, body: unknown) {
  const response = await fetch(url, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`POST ${url} answered ${response.status}`);

  return response.json();
}

/** Storage checks the grant's policy against the fields before the file, so the file goes last. */
async function postToStorage(grant: UploadGrant, image: File) {
  const formData = new FormData();
  Object.entries(grant.fields).forEach(([name, value]) => formData.append(name, value));
  formData.append('file', image);

  const response = await fetch(grant.url, { method: 'POST', body: formData });
  if (!response.ok) throw new Error(`Storage refused the image upload with ${response.status}`);
}

/**
 * The backend grants an upload at `${imageUrl}/uploads` and confirms it at `imageUrl`, for Tournament photos and
 * avatars alike. Resolves to the confirmation's JSON for the caller to parse. Only call with an image that
 * imageProblem accepted, so its type is one storage allows.
 */
export async function uploadImage(imageUrl: string, image: File): Promise<unknown> {
  const contentType = ImageContentType.parse(image.type);
  const grant = parseLeniently(UploadGrant, await postJson(`${imageUrl}/uploads`, { contentType }));
  await postToStorage(grant, image);

  return postJson(imageUrl, { mediaId: grant.mediaId });
}
