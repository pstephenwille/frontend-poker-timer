import { uploadImage } from '../media/image-upload';

const photoUrl = (tournamentId: string) => `/api/tournaments/${tournamentId}/photo`;

/** Only call with a photo that draftProblems accepted. The confirmation's Tournament isn't needed, since the Leaderboard shows next. */
export async function uploadTournamentPhoto(tournamentId: string, photo: File) {
  await uploadImage(photoUrl(tournamentId), photo);
}
