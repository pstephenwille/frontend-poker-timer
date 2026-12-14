import type { MemberSummary } from '@pstephenwille/poker-timer-contracts';
import { me as ann, members, tournament as tournamentFixture } from '@pstephenwille/poker-timer-contracts/fixtures';
import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { failPhotoStorage, PHOTO_MEDIA_ID, PHOTO_STORAGE_URL, requestsTo, serveEditableTournament, serveLeaderboard, serveMembers, signIn, signInAsAdmin } from '../testing/fake-backend';
import { inactiveCal, openRecordForm, participant, save, winningHandChoice } from '../testing/record-tournament-form';

const dee: MemberSummary = {
  id: '0b7f3e2a-9c4d-4e1f-8a6b-5c2d7e9f1a3b',
  displayName: 'Dee',
  username: null,
  avatarUrl: null,
  active: true,
  isAdmin: false,
};
/** Noon UTC falls on Jun 13 from UTC−11 to UTC+11, so the date /admin shows doesn't depend on the machine's time zone. */
const tournament = { ...tournamentFixture, playedOn: Date.UTC(2026, 5, 13, 12) };
const EDIT_URL = `/admin/tournaments/${tournament.id}`;
const TOURNAMENT_URL = `/api/tournaments/${tournament.id}`;

const PHOTO_URL = `${TOURNAMENT_URL}/photo`;
const STORED_PHOTO_URL = tournament.photo?.status === 'ready' ? tournament.photo.url : 'the fixture has no ready photo';
const newPhoto = new File(['new photo bytes'], 'final-table.jpg', { type: 'image/jpeg' });

const patchesSent = () => requestsTo(TOURNAMENT_URL).filter((init) => init?.method === 'PATCH');
const photoRequestMethods = () => requestsTo(PHOTO_URL).map((init) => init?.method);
const storedPhoto = () => screen.queryByRole('img', { name: "The Tournament's photo" });

async function reopenEditForm(user: UserEvent) {
  await findTournamentRowTexts();
  await user.click(screen.getByRole('link', { name: 'Edit' }));
  await screen.findByRole('form', { name: 'Edit a Tournament' });
}
const patchBodies = () => patchesSent().map((init) => JSON.parse(String(init?.body)));

async function findTournamentRowTexts() {
  const table = await screen.findByRole('table', { name: 'Tournaments' });
  const [, tournamentRow] = within(table).getAllByRole('row');

  return within(tournamentRow).getAllByRole('cell').map((cell) => cell.textContent);
}

describe('editing a Tournament at /admin/tournaments/:id', () => {
  beforeEach(() => {
    serveLeaderboard([]);
    serveMembers(members);
    serveEditableTournament(tournament);
    signInAsAdmin(ann);
  });

  test('changing only the Winning Hand sends only winningHand and returns to /admin, which shows it', async () => {
    const user = openRecordForm(EDIT_URL);
    await screen.findByRole('form', { name: 'Edit a Tournament' });
    expect(winningHandChoice()).toHaveDisplayValue('Full House');

    await user.selectOptions(winningHandChoice(), 'Flush');
    await save(user);

    expect(await findTournamentRowTexts()).toEqual(['Jun 13, 2026', 'Ann.AllIn', 'Flush', '$120', '3', 'Edit']);
    expect(patchBodies()).toEqual([{ winningHand: 'flush' }]);
  });

  test('a Participant deactivated since is offered, checked, and kept when another Participant is added', async () => {
    serveMembers([...members, dee]);
    const user = openRecordForm(EDIT_URL);
    expect(await participant(inactiveCal.displayName)).toBeChecked();

    await user.click(await participant(dee.displayName));
    await save(user);

    expect(await findTournamentRowTexts()).toEqual(['Jun 13, 2026', 'Ann.AllIn', 'Full House', '$120', '4', 'Edit']);
    const [{ participantIds }] = patchBodies();
    expect(participantIds).toEqual(expect.arrayContaining([inactiveCal.id, dee.id]));
    expect(participantIds).toHaveLength(4);
  });

  test('Cancel returns to /admin without saving', async () => {
    const user = openRecordForm(EDIT_URL);
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Winning Hand' }), 'Flush');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(await findTournamentRowTexts()).toEqual(['Jun 13, 2026', 'Ann.AllIn', 'Full House', '$120', '3', 'Edit']);
    expect(patchesSent()).toEqual([]);
  });
  test('Save with nothing changed returns to /admin without sending anything', async () => {
    const user = openRecordForm(EDIT_URL);
    await screen.findByRole('form', { name: 'Edit a Tournament' });

    await save(user);

    expect(await findTournamentRowTexts()).toEqual(['Jun 13, 2026', 'Ann.AllIn', 'Full House', '$120', '3', 'Edit']);
    expect(patchesSent()).toEqual([]);
  });

  test('replacing the photo uploads the new one when Save sends the other changes, and it shows as processing', async () => {
    const user = openRecordForm(EDIT_URL);
    await screen.findByRole('form', { name: 'Edit a Tournament' });

    await user.selectOptions(winningHandChoice(), 'Flush');
    await user.upload(screen.getByLabelText('Replace photo'), newPhoto);
    await save(user);
    await reopenEditForm(user);

    expect(patchBodies()).toEqual([{ winningHand: 'flush' }]);
    expect(JSON.parse(String(requestsTo(`${PHOTO_URL}/uploads`)[0]?.body))).toEqual({ contentType: 'image/jpeg' });
    expect((requestsTo(PHOTO_STORAGE_URL)[0]?.body as FormData).get('file')).toBe(newPhoto);
    expect(JSON.parse(String(requestsTo(PHOTO_URL)[0]?.body))).toEqual({ mediaId: PHOTO_MEDIA_ID });
    expect(storedPhoto()).not.toBeInTheDocument();
    expect(screen.getByText('The photo is still processing.')).toBeInTheDocument();
  });

  test('removing the photo and saving deletes it, so the Tournament has no photo', async () => {
    const user = openRecordForm(EDIT_URL);
    await screen.findByRole('form', { name: 'Edit a Tournament' });
    expect(storedPhoto()).toHaveAttribute('src', STORED_PHOTO_URL);

    await user.click(screen.getByRole('button', { name: 'Remove photo' }));
    await save(user);
    await reopenEditForm(user);

    expect(photoRequestMethods()).toEqual(['DELETE']);
    expect(patchesSent()).toEqual([]);
    expect(storedPhoto()).not.toBeInTheDocument();
    expect(screen.getByText('No photo')).toBeInTheDocument();
  });

  test('a photo chosen and then removed is not uploaded, and the stored photo is deleted', async () => {
    const user = openRecordForm(EDIT_URL);
    await screen.findByRole('form', { name: 'Edit a Tournament' });

    await user.upload(screen.getByLabelText('Replace photo'), newPhoto);
    await user.click(screen.getByRole('button', { name: 'Remove photo' }));
    await save(user);
    await reopenEditForm(user);

    expect(photoRequestMethods()).toEqual(['DELETE']);
    expect(screen.getByText('No photo')).toBeInTheDocument();
  });

  test('Keep photo undoes Remove photo, so Save leaves the photo alone', async () => {
    const user = openRecordForm(EDIT_URL);
    await screen.findByRole('form', { name: 'Edit a Tournament' });

    await user.click(screen.getByRole('button', { name: 'Remove photo' }));
    await user.click(screen.getByRole('button', { name: 'Keep photo' }));
    await save(user);
    await reopenEditForm(user);

    expect(photoRequestMethods()).toEqual([]);
    expect(storedPhoto()).toHaveAttribute('src', STORED_PHOTO_URL);
  });

  test('a photo that fails to upload after the other changes saved says so, and stays on the form', async () => {
    failPhotoStorage();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = openRecordForm(EDIT_URL);
    await screen.findByRole('form', { name: 'Edit a Tournament' });

    await user.selectOptions(winningHandChoice(), 'Flush');
    await user.upload(screen.getByLabelText('Replace photo'), newPhoto);
    await save(user);

    expect(await screen.findByRole('alert')).toHaveTextContent("The other changes were saved, but the photo wasn't. Try again.");
    expect(screen.getByRole('form', { name: 'Edit a Tournament' })).toBeInTheDocument();
  });

  test('a Tournament the backend does not have is said to be missing, with a way back to /admin', async () => {
    openRecordForm('/admin/tournaments/9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b');

    expect(await screen.findByRole('alert')).toHaveTextContent('There is no such Tournament.');
    expect(screen.getByRole('link', { name: 'Back to Admin' })).toHaveAttribute('href', '/admin');
  });
});

describe('who can edit a Tournament', () => {
  beforeEach(() => {
    serveMembers(members);
    serveEditableTournament(tournament);
  });

  test("a Member who isn't an Admin is told only an Admin can see the page", async () => {
    signIn(ann);

    openRecordForm(EDIT_URL);

    expect(await screen.findByText('Only an Admin can see this page')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Edit a Tournament' })).not.toBeInTheDocument();
  });

  test('a visitor signed out is offered Sign in, coming back to the same Tournament', async () => {
    openRecordForm(EDIT_URL);

    const page = await screen.findByRole('main');
    expect(await within(page).findByRole('link', { name: 'Sign in' }))
      .toHaveAttribute('href', `/api/auth/login?returnTo=${encodeURIComponent(EDIT_URL)}`);
  });
});
