import { me as ann, members, tournament } from '@pstephenwille/poker-timer-contracts/fixtures';
import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, test } from 'vitest';
import { requestsTo, serveEditableTournament, serveLeaderboard, serveMembers, signIn, signInAsAdmin } from '../testing/fake-backend';
import { inactiveCal, openRecordForm, participant, save, winningHandChoice } from '../testing/record-tournament-form';

const dee = { id: '0b7f3e2a-9c4d-4e1f-8a6b-5c2d7e9f1a3b', displayName: 'Dee', avatarUrl: null, active: true };
const EDIT_URL = `/admin/tournaments/${tournament.id}`;
const TOURNAMENT_URL = `/api/tournaments/${tournament.id}`;

const patchesSent = () => requestsTo(TOURNAMENT_URL).filter((init) => init?.method === 'PATCH');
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
