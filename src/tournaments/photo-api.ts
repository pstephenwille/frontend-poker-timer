import { uploadImage } from '../media/image-upload';

const photoUrl = (tournamentId: string) => `/api/tournaments/${tournamentId}/photo`;

/** Only call with a photo that draftProblems accepted. The confirmation's Tournament isn't needed, since the Leaderboard shows next. */
export async function uploadTournamentPhoto(tournamentId: string, photo: File) {
  await uploadImage(photoUrl(tournamentId), photo);
}

/** The backend answers 204 with no body. */
export async function removeTournamentPhoto(tournamentId: string) {
  const url = photoUrl(tournamentId);
  const response = await fetch(url, { method: 'DELETE' });
  if (!response.ok) throw new Error(`DELETE ${url} answered ${response.status}`);
}
