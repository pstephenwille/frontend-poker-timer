import type {
  ErrorEnvelope,
  LeaderboardEntry,
  Me,
  MemberProfile,
  MemberSummary,
  Tournament,
  TournamentPage,
  UpdateTournament,
} from '@pstephenwille/poker-timer-contracts';
import { tournament } from '@pstephenwille/poker-timer-contracts/fixtures';
import { vi } from 'vitest';
import type { MemberAction } from '../admin/member-actions-api';

type RouteResponder = (init?: RequestInit) => Response | Promise<Response>;

const LEADERBOARD_URL = '/api/leaderboard';
const ME_URL = '/api/me';
const LOGOUT_URL = '/api/auth/logout';
const MEMBERS_URL = '/api/members';
const TOURNAMENTS_URL = '/api/tournaments';
const memberActionUrl = (action: MemberAction, member: MemberSummary) => `/api/admin/users/${member.id}/${action}`;
export const PHOTO_GRANT_URL = `/api/tournaments/${tournament.id}/photo/uploads`;
export const PHOTO_STORAGE_URL = 'https://media.example.test/uploads';
export const PHOTO_CONFIRM_URL = `/api/tournaments/${tournament.id}/photo`;
export const PHOTO_GRANT_FIELDS = { key: 'uploads/7a1e2c3d.jpg', policy: 'example-policy' };
export const PHOTO_MEDIA_ID = '7a1e2c3d-4b5f-4e6a-8c9d-0e1f2a3b4c5d';
export const AVATAR_GRANT_URL = '/api/me/avatar/uploads';
export const AVATAR_CONFIRM_URL = '/api/me/avatar';
export const AVATAR_MEDIA_ID = '3c9b8a7d-6e5f-4a3b-9c2d-1e0f9a8b7c6d';
const CREATED = 201;
const NO_CONTENT = 204;
const FORBIDDEN = 403;
const CONFLICT = 409;
const ONE_HOUR_MILLIS = 60 * 60 * 1000;

const signedOut: RouteResponder = () => Response.json({ error: { code: 'unauthorized', message: 'Sign in first' } }, { status: 401 });
const serverError: RouteResponder = () => new Response('Bad gateway', { status: 502 });
const notFound: RouteResponder = () => new Response('Not found', { status: 404 });

let responderByUrl = new Map<string, RouteResponder>();
let servedMembers: MemberSummary[] = [];

/** Most routes answer whatever the method; one registered with its method, like PATCH /api/me, is told apart from GET. */
const routeWithMethod = (method: string, url: string) => `${method} ${url}`;

function responderFor(url: string, method = 'GET') {
  return responderByUrl.get(routeWithMethod(method, url)) ?? responderByUrl.get(url) ?? notFound;
}

/**
 * Called before each test, so every test starts signed out with no Leaderboard served.
 * Kept apart from render-app so the setup file loads no app code before a test's vi.mock.
 */
export function resetFakeBackend() {
  responderByUrl = new Map([[ME_URL, signedOut]]);
  servedMembers = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => responderFor(url, init?.method)(init)));
}

export function serveLeaderboard(entries: LeaderboardEntry[]) {
  responderByUrl.set(LEADERBOARD_URL, () => Response.json(entries));
}

export function failLeaderboard() {
  responderByUrl.set(LEADERBOARD_URL, serverError);
}

export function signIn(me: Me) {
  responderByUrl.set(ME_URL, () => Response.json(me));
}

/** The real backend's Me changes once an avatar's processing finishes, so later checks need a later answer. */
export function serveMeInTurn(answers: Me[]) {
  let answersGiven = 0;
  responderByUrl.set(ME_URL, () => {
    const answer = answers[Math.min(answersGiven, answers.length - 1)];
    answersGiven += 1;

    return Response.json(answer);
  });
}

export function signInAsAdmin(me: Me) {
  signIn({ ...me, isAdmin: true });
}

export function failMe() {
  responderByUrl.set(ME_URL, serverError);
}

export function acceptUsernameUpdates(updatedMe: Me) {
  responderByUrl.set(routeWithMethod('PATCH', ME_URL), () => Response.json(updatedMe));
}

/** The backend's answer waits until the returned function is called, so the avatar can change while the save runs. */
export function holdUsernameUpdate(updatedMe: Me): () => void {
  let answer = () => {};
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  responderByUrl.set(routeWithMethod('PATCH', ME_URL), async () => {
    await answered;

    return Response.json(updatedMe);
  });

  return answer;
}

export function refuseTakenUsername() {
  const envelope = { error: { code: 'username_taken', message: 'That username is already in use' } };
  responderByUrl.set(routeWithMethod('PATCH', ME_URL), () => Response.json(envelope, { status: CONFLICT }));
}

export function serveSignOut(signOutUrl: string) {
  responderByUrl.set(LOGOUT_URL, () => Response.json({ signOutUrl }));
}

export function failSignOut() {
  responderByUrl.set(LOGOUT_URL, serverError);
}

export function serveMemberProfile(profile: MemberProfile) {
  responderByUrl.set(`${MEMBERS_URL}/${profile.id}`, () => Response.json(profile));
}

export function serveMembers(members: MemberSummary[]) {
  servedMembers = members;
  responderByUrl.set(MEMBERS_URL, () => Response.json(members));
}

/** The backend's answer waits until the returned function is called, so a later request can be answered first. */
export function holdMembers(members: MemberSummary[]): () => void {
  let answer = () => {};
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  responderByUrl.set(MEMBERS_URL, async () => {
    await answered;

    return Response.json(members);
  });

  return answer;
}

export function failMembers() {
  responderByUrl.set(MEMBERS_URL, serverError);
}

const memberChangeByAction: Record<MemberAction, Partial<MemberSummary>> = {
  deactivate: { active: false },
  reactivate: { active: true },
  'grant-admin': { isAdmin: true },
  'revoke-admin': { isAdmin: false },
};

function memberAfter(action: MemberAction, member: MemberSummary): MemberSummary {
  return { ...member, ...memberChangeByAction[action] };
}

export function acceptMemberAction(action: MemberAction, member: MemberSummary) {
  responderByUrl.set(routeWithMethod('POST', memberActionUrl(action, member)), () => Response.json(memberAfter(action, member)));
}

/** The backend's answer waits until the returned function is called, so a test can look at the page while the request runs. */
export function holdMemberAction(action: MemberAction, member: MemberSummary): () => void {
  let answer = () => {};
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  responderByUrl.set(routeWithMethod('POST', memberActionUrl(action, member)), async () => {
    await answered;

    return Response.json(memberAfter(action, member));
  });

  return answer;
}

export function refuseMemberAction(action: MemberAction, member: MemberSummary, status: number, envelope: ErrorEnvelope) {
  responderByUrl.set(routeWithMethod('POST', memberActionUrl(action, member)), () => Response.json(envelope, { status }));
}

export function acceptTournaments() {
  responderByUrl.set(TOURNAMENTS_URL, () => Response.json(tournament, { status: CREATED }));
}

const tournamentPageUrl = (cursor: string) => `${TOURNAMENTS_URL}?cursor=${encodeURIComponent(cursor)}`;

/** Each page's nextCursor leads to the page after it, as the backend's cursor does. */
export function serveTournamentPages(pages: TournamentPage[]) {
  const [firstPage] = pages;
  responderByUrl.set(routeWithMethod('GET', TOURNAMENTS_URL), () => Response.json(firstPage));
  pages.forEach((page, pageIndex) => {
    const nextPage = pages[pageIndex + 1];
    if (page.nextCursor && nextPage) {
      responderByUrl.set(routeWithMethod('GET', tournamentPageUrl(page.nextCursor)), () => Response.json(nextPage));
    }
  });
}

export function failTournamentPages() {
  responderByUrl.set(routeWithMethod('GET', TOURNAMENTS_URL), serverError);
}

export function failTournamentPageAfter(cursor: string) {
  responderByUrl.set(routeWithMethod('GET', tournamentPageUrl(cursor)), serverError);
}

function participantsAfter(stored: Tournament, participantIds: string[] | undefined) {
  if (!participantIds) return stored.participants;
  const knownParticipants = [...stored.participants, ...servedMembers];

  return participantIds.map((participantId) => {
    const known = knownParticipants.find((participant) => participant.id === participantId);
    if (!known) throw new Error(`The fake backend knows no Member ${participantId}`);

    return { id: known.id, displayName: known.displayName };
  });
}

function editedTournament(stored: Tournament, changes: UpdateTournament): Tournament {
  const { participantIds, ...otherChanges } = changes;

  return { ...stored, ...otherChanges, participants: participantsAfter(stored, participantIds) };
}

/**
 * Each PATCH's changes are kept, and so is each photo replaced or removed, so /admin and the edit form, fetched after
 * Save, show the Tournament as the real backend would. A replaced photo stays "processing", as it does until resized.
 */
export function serveEditableTournament(original: Tournament) {
  let stored = original;
  const tournamentUrl = `${TOURNAMENTS_URL}/${original.id}`;
  const photoUrl = `${tournamentUrl}/photo`;
  responderByUrl.set(routeWithMethod('GET', tournamentUrl), () => Response.json(stored));
  responderByUrl.set(routeWithMethod('GET', TOURNAMENTS_URL), () => Response.json({ items: [stored], nextCursor: null }));
  responderByUrl.set(routeWithMethod('PATCH', tournamentUrl), (init) => {
    stored = editedTournament(stored, JSON.parse(String(init?.body)));

    return Response.json(stored);
  });
  responderByUrl.set(routeWithMethod('POST', `${photoUrl}/uploads`), () => Response.json(uploadGrant(PHOTO_MEDIA_ID), { status: CREATED }));
  acceptStoragePosts();
  responderByUrl.set(routeWithMethod('POST', photoUrl), () => {
    stored = { ...stored, photo: { status: 'processing' } };

    return Response.json(stored);
  });
  responderByUrl.set(routeWithMethod('DELETE', photoUrl), () => {
    stored = { ...stored, photo: null };

    return new Response(null, { status: NO_CONTENT });
  });
}

export function refuseTournaments(status: number, envelope: ErrorEnvelope) {
  responderByUrl.set(TOURNAMENTS_URL, () => Response.json(envelope, { status }));
}

/** The grant expires an hour after the request, as the backend's does. */
function uploadGrant(mediaId: string) {
  return { mediaId, url: PHOTO_STORAGE_URL, fields: PHOTO_GRANT_FIELDS, expiresAt: Date.now() + ONE_HOUR_MILLIS };
}

function acceptStoragePosts() {
  responderByUrl.set(PHOTO_STORAGE_URL, () => new Response(null, { status: NO_CONTENT }));
}

export function servePhotoUploads() {
  responderByUrl.set(PHOTO_GRANT_URL, () => Response.json(uploadGrant(PHOTO_MEDIA_ID), { status: CREATED }));
  acceptStoragePosts();
  responderByUrl.set(PHOTO_CONFIRM_URL, () => Response.json({ ...tournament, photo: { status: 'processing' } }));
}

/** Confirming answers with the Member's Me, whose avatarStatus is "processing" until the backend has resized the image. */
export function serveAvatarUploads(confirmedMe: Me) {
  responderByUrl.set(routeWithMethod('POST', AVATAR_GRANT_URL), () => Response.json(uploadGrant(AVATAR_MEDIA_ID), { status: CREATED }));
  acceptStoragePosts();
  responderByUrl.set(routeWithMethod('POST', AVATAR_CONFIRM_URL), () => Response.json(confirmedMe));
}

/** Like the real backend, removing answers 204 with no body, and GET /api/me answers with the Google avatar from then on. */
export function acceptAvatarRemoval(meWithGoogleAvatar: Me) {
  responderByUrl.set(routeWithMethod('DELETE', AVATAR_CONFIRM_URL), () => {
    signIn(meWithGoogleAvatar);

    return new Response(null, { status: NO_CONTENT });
  });
}

/** The removal succeeds but every later GET /api/me fails, so the Google avatar's URL can't be learned. */
export function acceptAvatarRemovalThenFailMe() {
  responderByUrl.set(routeWithMethod('DELETE', AVATAR_CONFIRM_URL), () => new Response(null, { status: NO_CONTENT }));
  failMe();
}

/** Storage refuses the post, as S3 does when the grant's policy isn't met. */
export function failPhotoStorage() {
  responderByUrl.set(PHOTO_STORAGE_URL, () => new Response('<Error><Code>AccessDenied</Code></Error>', { status: FORBIDDEN }));
}

export function requestedUrls() {
  return vi.mocked(fetch).mock.calls.map(([requestedUrl]) => String(requestedUrl));
}

export function requestsTo(url: string) {
  return vi.mocked(fetch).mock.calls
    .filter(([requestedUrl]) => requestedUrl === url)
    .map(([, init]) => init);
}
