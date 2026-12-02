import { CreateTournament, ErrorEnvelope, Tournament, TournamentPage, UpdateTournament } from '@pstephenwille/poker-timer-contracts';
import { parseLeniently, safeParseLeniently } from '../parse-leniently';

const TOURNAMENTS_URL = '/api/tournaments';

/** The backend refused the Tournament and said why, in words meant for the person recording it. */
export class TournamentRefusedError extends Error {}

export class TournamentNotFoundError extends Error {}

const NOT_FOUND = 404;

async function refusalMessage(response: Response): Promise<string | null> {
  const envelope = safeParseLeniently(ErrorEnvelope, await response.json().catch(() => null));

  return envelope.success ? envelope.data.error.message : null;
}

async function sendTournament(method: 'POST' | 'PATCH', url: string, body: CreateTournament | UpdateTournament): Promise<Tournament> {
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const message = await refusalMessage(response);
    if (message) throw new TournamentRefusedError(message);
    throw new Error(`${method} ${url} answered ${response.status}`);
  }

  return parseLeniently(Tournament, await response.json());
}

const tournamentUrl = (tournamentId: string) => `${TOURNAMENTS_URL}/${tournamentId}`;

export function recordTournament(details: CreateTournament): Promise<Tournament> {
  return sendTournament('POST', TOURNAMENTS_URL, details);
}

export function updateTournament(tournamentId: string, changes: UpdateTournament): Promise<Tournament> {
  return sendTournament('PATCH', tournamentUrl(tournamentId), changes);
}

export async function fetchTournament(tournamentId: string): Promise<Tournament> {
  const url = tournamentUrl(tournamentId);
  const response = await fetch(url);
  if (response.status === NOT_FOUND) throw new TournamentNotFoundError(`GET ${url} answered ${NOT_FOUND}`);
  if (!response.ok) {
    throw new Error(`GET ${url} answered ${response.status}`);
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
