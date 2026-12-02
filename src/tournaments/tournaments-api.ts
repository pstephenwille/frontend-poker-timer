import { CreateTournament, ErrorEnvelope, Tournament, TournamentPage } from '@pstephenwille/poker-timer-contracts';
import { parseLeniently, safeParseLeniently } from '../parse-leniently';

const TOURNAMENTS_URL = '/api/tournaments';

/** The backend refused the Tournament and said why, in words meant for the person recording it. */
export class TournamentRefusedError extends Error {}

async function refusalMessage(response: Response): Promise<string | null> {
  const envelope = safeParseLeniently(ErrorEnvelope, await response.json().catch(() => null));

  return envelope.success ? envelope.data.error.message : null;
}

export async function recordTournament(details: CreateTournament): Promise<Tournament> {
  const response = await fetch(TOURNAMENTS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(details),
  });
  if (!response.ok) {
    const message = await refusalMessage(response);
    if (message) throw new TournamentRefusedError(message);
    throw new Error(`POST ${TOURNAMENTS_URL} answered ${response.status}`);
  }

  return parseLeniently(Tournament, await response.json());
}

const tournamentPageUrl = (cursor: string | null) =>
  cursor === null ? TOURNAMENTS_URL : `${TOURNAMENTS_URL}?cursor=${encodeURIComponent(cursor)}`;

/** Newest first; a page's nextCursor, passed back, fetches the page after it. */
export async function fetchTournamentPage(cursor: string | null): Promise<TournamentPage> {
  const url = tournamentPageUrl(cursor);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`GET ${url} answered ${response.status}`);
  }

  return parseLeniently(TournamentPage, await response.json());
}
