import type { Tournament, TournamentPage } from '@pstephenwille/poker-timer-contracts';
import { me as ann, members, tournament } from '@pstephenwille/poker-timer-contracts/fixtures';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
  acceptMemberAction,
  failMe,
  failMembers,
  failTournamentPageAfter,
  failTournamentPages,
  holdMemberAction,
  refuseMemberAction,
  requestedUrls,
  serveLeaderboard,
  serveMembers,
  serveTournamentPages,
  signIn,
  signInAsAdmin,
} from '../testing/fake-backend';
import { openAccountMenu } from '../testing/account-menu';
import { renderApp } from '../testing/render-app';

const LEAVING_LOCKED_HINT = 'Pause the game to leave the timer';
const NOT_AN_ADMIN_MESSAGE = 'Only an Admin can see this page';
const [annMember, bob, cal] = members;
const BAD_REQUEST = 400;
const NOT_FOUND = 404;
const FORBIDDEN = 403;
const NO_TOURNAMENTS: TournamentPage = { items: [], nextCursor: null };

const rowTexts = (row: HTMLElement) =>
  within(row).getAllByRole('cell').map((cell) => cell.textContent);

const annsFullHouse: Tournament = { ...tournament, playedOn: Date.UTC(2026, 5, 13, 12) };

const bobsTwoPair: Tournament = {
  ...tournament,
  id: '5d2a7b9c-1e3f-4a6b-8c0d-2e4f6a8b0c1d',
  playedOn: Date.UTC(2026, 5, 20, 12),
  participants: tournament.participants.slice(0, 2),
  winnerId: bob.id,
  finalHandOpponentIds: [annMember.id],
  winningHand: 'two_pair',
  pot: 80,
};

async function findTournamentRows() {
  const table = await screen.findByRole('table', { name: 'Tournaments' });
  const [, ...tournamentRows] = within(table).getAllByRole('row');

  return tournamentRows;
}

async function findMemberRow(displayName: string) {
  const membersList = await screen.findByRole('list', { name: 'Members' });

  return within(membersList).findByRole('listitem', { name: displayName });
}

describe('the /admin page', () => {
  beforeEach(() => {
    serveLeaderboard([]);
    serveMembers(members);
    serveTournamentPages([NO_TOURNAMENTS]);
  });

  test('an Admin opens it from the account menu', async () => {
    signInAsAdmin(ann);
    const user = userEvent.setup();
    renderApp();
    await openAccountMenu(user);

    await user.click(screen.getByRole('link', { name: 'Admin' }));

    expect(await screen.findByRole('heading', { name: 'Admin' })).toBeInTheDocument();
    expect(screen.queryByText(NOT_AN_ADMIN_MESSAGE)).not.toBeInTheDocument();
  });

  test("a Member who isn't an Admin is offered no Admin in the account menu", async () => {
    signIn(ann);
    const user = userEvent.setup();
    renderApp();
    await openAccountMenu(user);

    expect(screen.getByRole('link', { name: 'Me' })).toBeInTheDocument();
    expect(screen.queryByText('Admin')).not.toBeInTheDocument();
  });

  test("a Member who isn't an Admin is told only an Admin can see the page", async () => {
    signIn(ann);

    renderApp('/admin');

    expect(await screen.findByText(NOT_AN_ADMIN_MESSAGE)).toBeInTheDocument();
  });

  test('a visitor signed out is offered Sign in, coming back to /admin', async () => {
    renderApp('/admin');

    const page = await screen.findByRole('main');
    expect(await within(page).findByRole('link', { name: 'Sign in' }))
      .toHaveAttribute('href', '/api/auth/login?returnTo=%2Fadmin');
    expect(within(page).queryByText(NOT_AN_ADMIN_MESSAGE)).not.toBeInTheDocument();
  });

  test('says so when the account cannot be checked', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    failMe();

    renderApp('/admin');

    const page = await screen.findByRole('main');
    expect(await within(page).findByRole('alert')).toHaveTextContent('Reload the page to try again');
    expect(within(page).queryByText(NOT_AN_ADMIN_MESSAGE)).not.toBeInTheDocument();
  });

  test('Admin is disabled in the account menu while Running', async () => {
    signInAsAdmin(ann);
    const user = userEvent.setup();
    renderApp();
    await user.click(await screen.findByRole('button', { name: 'Start' }));
    await openAccountMenu(user);

    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
    expect(screen.getByText('Admin')).toHaveAttribute('title', LEAVING_LOCKED_HINT);
  });
});

describe('the Members section', () => {
  beforeEach(() => {
    serveLeaderboard([]);
    serveMembers(members);
    serveTournamentPages([NO_TOURNAMENTS]);
    signInAsAdmin(ann);
  });

  test("the Admin's own row shows the Admin badge and no actions, so no Remove Admin", async () => {
    serveMembers([{ ...annMember, isAdmin: true }, bob, cal]);

    renderApp('/admin');

    const ownRow = await findMemberRow(annMember.displayName);
    expect(within(ownRow).getByText('Admin')).toBeInTheDocument();
    expect(within(ownRow).queryByRole('button')).not.toBeInTheDocument();
  });

  test("a Member's username shows on their row, and nothing shows when it's unset", async () => {
    serveMembers([annMember, { ...bob, username: 'bobby' }, cal]);

    renderApp('/admin');

    const bobRow = await findMemberRow(bob.displayName);
    expect(within(bobRow).getByText('@bobby')).toBeInTheDocument();
    const calRow = await findMemberRow(cal.displayName);
    expect(within(calRow).queryByText(/^@/)).not.toBeInTheDocument();
  });

  test('an active Member is offered Deactivate, and a deactivated one the Deactivated badge and Reactivate', async () => {
    renderApp('/admin');

    const bobRow = await findMemberRow(bob.displayName);
    expect(within(bobRow).getByRole('button', { name: 'Deactivate' })).toBeInTheDocument();
    expect(within(bobRow).queryByText('Deactivated')).not.toBeInTheDocument();
    const calRow = await findMemberRow(cal.displayName);
    expect(within(calRow).getByText('Deactivated')).toBeInTheDocument();
    expect(within(calRow).getByRole('button', { name: 'Reactivate' })).toBeInTheDocument();
    expect(within(calRow).queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument();
  });

  test('Deactivate is disabled while it runs, and the row changes once the backend confirms', async () => {
    const answerDeactivate = holdMemberAction('deactivate', bob);
    const user = userEvent.setup();
    renderApp('/admin');
    const bobRow = await findMemberRow(bob.displayName);

    await user.click(within(bobRow).getByRole('button', { name: 'Deactivate' }));

    expect(within(bobRow).getByRole('button', { name: 'Deactivate' })).toBeDisabled();
    expect(within(bobRow).queryByText('Deactivated')).not.toBeInTheDocument();
    answerDeactivate();
    expect(await within(bobRow).findByRole('button', { name: 'Reactivate' })).toBeEnabled();
    expect(within(bobRow).getByText('Deactivated')).toBeInTheDocument();
  });

  test('Make Admin is disabled while it runs, and the row then shows the Admin badge and Remove Admin', async () => {
    const answerGrant = holdMemberAction('grant-admin', cal);
    const user = userEvent.setup();
    renderApp('/admin');
    const calRow = await findMemberRow(cal.displayName);

    await user.click(within(calRow).getByRole('button', { name: 'Make Admin' }));

    expect(within(calRow).getByRole('button', { name: 'Make Admin' })).toBeDisabled();
    expect(within(calRow).getByRole('button', { name: 'Reactivate' })).toBeDisabled();
    expect(within(calRow).queryByText('Admin')).not.toBeInTheDocument();
    answerGrant();
    expect(await within(calRow).findByRole('button', { name: 'Remove Admin' })).toBeEnabled();
    expect(within(calRow).getByText('Admin')).toBeInTheDocument();
  });

  test('Remove Admin drops the Admin badge and brings back Make Admin', async () => {
    acceptMemberAction('revoke-admin', bob);
    const user = userEvent.setup();
    renderApp('/admin');
    const bobRow = await findMemberRow(bob.displayName);
    expect(within(bobRow).getByText('Admin')).toBeInTheDocument();

    await user.click(within(bobRow).getByRole('button', { name: 'Remove Admin' }));

    expect(await within(bobRow).findByRole('button', { name: 'Make Admin' })).toBeEnabled();
    expect(within(bobRow).queryByText('Admin')).not.toBeInTheDocument();
    expect(within(bobRow).getByRole('button', { name: 'Deactivate' })).toBeEnabled();
  });

  test('should the backend refuse Remove Admin as one\'s own, its message shows and the Admin badge stays', async () => {
    const refusal = { error: { code: 'cannot_remove_own_admin', message: 'An admin cannot remove their own admin role' } };
    refuseMemberAction('revoke-admin', bob, BAD_REQUEST, refusal);
    const user = userEvent.setup();
    renderApp('/admin');
    const bobRow = await findMemberRow(bob.displayName);

    await user.click(within(bobRow).getByRole('button', { name: 'Remove Admin' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(refusal.error.message);
    expect(within(bobRow).getByText('Admin')).toBeInTheDocument();
    expect(within(bobRow).getByRole('button', { name: 'Remove Admin' })).toBeEnabled();
  });

  test('Reactivate brings back Deactivate and drops the Deactivated badge', async () => {
    acceptMemberAction('reactivate', cal);
    const user = userEvent.setup();
    renderApp('/admin');
    const calRow = await findMemberRow(cal.displayName);

    await user.click(within(calRow).getByRole('button', { name: 'Reactivate' }));

    expect(await within(calRow).findByRole('button', { name: 'Deactivate' })).toBeInTheDocument();
    await waitFor(() => expect(within(calRow).queryByText('Deactivated')).not.toBeInTheDocument());
  });

  test('a refused action shows the backend\'s message in a dismissible banner and leaves the row unchanged', async () => {
    const refusal = { error: { code: 'member_not_found', message: `No member with id ${bob.id}` } };
    refuseMemberAction('deactivate', bob, NOT_FOUND, refusal);
    const user = userEvent.setup();
    renderApp('/admin');
    const bobRow = await findMemberRow(bob.displayName);

    await user.click(within(bobRow).getByRole('button', { name: 'Deactivate' }));

    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent(refusal.error.message);
    expect(within(bobRow).getByRole('button', { name: 'Deactivate' })).toBeEnabled();
    expect(within(bobRow).queryByText('Deactivated')).not.toBeInTheDocument();
    await user.click(within(banner).getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('losing Admin mid-session: a 403 admin_only re-checks the account, and the page and menu drop Admin', async () => {
    const user = userEvent.setup();
    renderApp('/admin');
    const bobRow = await findMemberRow(bob.displayName);
    signIn(ann);
    refuseMemberAction('deactivate', bob, FORBIDDEN, { error: { code: 'admin_only', message: 'Only an admin can do this' } });

    await user.click(within(bobRow).getByRole('button', { name: 'Deactivate' }));

    expect(await screen.findByText(NOT_AN_ADMIN_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Members' })).not.toBeInTheDocument();
    await openAccountMenu(user);
    expect(screen.getByRole('link', { name: 'Me' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  });

  test('a 403 admin_only while the account still says Admin shows the backend\'s message', async () => {
    const refusal = { error: { code: 'admin_only', message: 'Only an admin can do this' } };
    refuseMemberAction('deactivate', bob, FORBIDDEN, refusal);
    const user = userEvent.setup();
    renderApp('/admin');
    const bobRow = await findMemberRow(bob.displayName);

    await user.click(within(bobRow).getByRole('button', { name: 'Deactivate' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(refusal.error.message);
    expect(within(bobRow).getByRole('button', { name: 'Deactivate' })).toBeEnabled();
  });
});

describe('the Tournaments section', () => {
  beforeEach(() => {
    serveLeaderboard([]);
    serveMembers(members);
    signInAsAdmin(ann);
  });

  test('one page of Tournaments, newest first, each with its date, Winner, Winning Hand, Pot, Participants and Edit, and no Delete', async () => {
    serveTournamentPages([{ items: [bobsTwoPair, annsFullHouse], nextCursor: null }]);

    renderApp('/admin');

    const [newerRow, olderRow] = await findTournamentRows();
    expect(rowTexts(newerRow)).toEqual(['Jun 20, 2026', 'Bob Jones', 'Two Pair', '$80', '2', 'Edit']);
    expect(rowTexts(olderRow)).toEqual(['Jun 13, 2026', 'Ann.AllIn', 'Full House', '$120', '3', 'Edit']);
    expect(within(newerRow).getByRole('presentation')).toHaveAttribute('src', bob.avatarUrl);
    expect(within(newerRow).getByRole('link', { name: 'Edit' })).toHaveAttribute('href', `/admin/tournaments/${bobsTwoPair.id}`);
    expect(within(olderRow).getByRole('link', { name: 'Edit' })).toHaveAttribute('href', `/admin/tournaments/${annsFullHouse.id}`);
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  });

  test('Show more appends the next page, following the cursor, and goes once there are no more', async () => {
    const SECOND_PAGE_CURSOR = 'second-page';
    serveTournamentPages([
      { items: [bobsTwoPair], nextCursor: SECOND_PAGE_CURSOR },
      { items: [annsFullHouse], nextCursor: null },
    ]);
    const user = userEvent.setup();
    renderApp('/admin');
    expect(await findTournamentRows()).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Show more' }));

    await waitFor(async () => expect(await findTournamentRows()).toHaveLength(2));
    const [firstPageRow, secondPageRow] = await findTournamentRows();
    expect(rowTexts(firstPageRow)[0]).toBe('Jun 20, 2026');
    expect(rowTexts(secondPageRow)[0]).toBe('Jun 13, 2026');
    expect(requestedUrls()).toContain(`/api/tournaments?cursor=${SECOND_PAGE_CURSOR}`);
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  });

  test('a Show more that fails says so in a dismissible banner and keeps the rows and Show more', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const SECOND_PAGE_CURSOR = 'second-page';
    serveTournamentPages([{ items: [bobsTwoPair], nextCursor: SECOND_PAGE_CURSOR }]);
    failTournamentPageAfter(SECOND_PAGE_CURSOR);
    const user = userEvent.setup();
    renderApp('/admin');
    await findTournamentRows();

    await user.click(screen.getByRole('button', { name: 'Show more' }));

    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent("The next Tournaments couldn't be loaded. Try again.");
    expect(await findTournamentRows()).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Show more' })).toBeEnabled();
    await user.click(within(banner).getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('says so when the Tournaments cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    failTournamentPages();

    renderApp('/admin');

    const tournamentsSection = await screen.findByRole('region', { name: 'Tournaments' });
    expect(await within(tournamentsSection).findByRole('alert')).toHaveTextContent('Reload the page to try again');
  });

  test('says there are no Tournaments yet when the backend has none', async () => {
    serveTournamentPages([NO_TOURNAMENTS]);

    renderApp('/admin');

    expect(await screen.findByText('No Tournaments yet')).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Tournaments' })).not.toBeInTheDocument();
  });

  test('still lists the Tournaments, with initials for avatars, when the Members cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    failMembers();
    serveTournamentPages([{ items: [bobsTwoPair], nextCursor: null }]);

    renderApp('/admin');

    const [bobsRow] = await findTournamentRows();
    expect(rowTexts(bobsRow)).toEqual(['Jun 20, 2026', 'Bob Jones', 'Two Pair', '$80', '2', 'Edit']);
    expect(within(bobsRow).queryByRole('presentation')).not.toBeInTheDocument();
  });
});
