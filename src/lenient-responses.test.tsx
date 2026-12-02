import type { LeaderboardEntry, Me } from '@pstephenwille/poker-timer-contracts';
import { me as ann, members } from '@pstephenwille/poker-timer-contracts/fixtures';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import {
  refuseMemberAction,
  serveLeaderboard,
  serveMembers,
  serveTournamentPages,
  signIn,
  signInAsAdmin,
} from './testing/fake-backend';
import { leaderboardEntry } from './testing/leaderboard-entries';
import { renderApp } from './testing/render-app';

const ACCOUNT_CHECK_FAILED = 'Your account could not be checked';
const NOT_FOUND = 404;

describe('a response from a newer backend', () => {
  test('with a key the frontend does not know on Me still signs the Member in', async () => {
    const meWithNewKey = { ...ann, timeZone: 'America/Denver' };
    signIn(meWithNewKey);

    renderApp();

    expect(await screen.findByRole('button', { name: 'Signed in as Ann.AllIn' })).toBeInTheDocument();
  });

  test('with a key the frontend does not know on a Leaderboard entry still lists the entry', async () => {
    const entryWithNewKey = { ...leaderboardEntry('Ann'), isAdmin: false };
    serveLeaderboard([entryWithNewKey]);

    renderApp('/leaderboard');

    const table = await screen.findByRole('table', { name: 'Leaderboard' });
    expect(within(table).getByRole('cell', { name: 'Ann' })).toBeInTheDocument();
  });

  test('refusing with a key the frontend does not know on the error still shows the backend\'s message', async () => {
    const [, bob] = members;
    const refusalWithNewKey = { error: { code: 'member_not_found', message: `No member with id ${bob.id}`, retryable: false } };
    serveLeaderboard([]);
    serveMembers(members);
    serveTournamentPages([{ items: [], nextCursor: null }]);
    signInAsAdmin(ann);
    refuseMemberAction('deactivate', bob, NOT_FOUND, refusalWithNewKey);
    const user = userEvent.setup();
    renderApp('/admin');
    const membersList = await screen.findByRole('list', { name: 'Members' });
    const bobRow = await within(membersList).findByRole('listitem', { name: bob.displayName });

    await user.click(within(bobRow).getByRole('button', { name: 'Deactivate' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(refusalWithNewKey.error.message);
  });
});

describe('a response the frontend cannot read', () => {
  test('missing a key the frontend needs on Me fails the account check', async () => {
    const meWithoutDisplayName: Partial<Me> = { ...ann };
    delete meWithoutDisplayName.displayName;
    signIn(meWithoutDisplayName as Me);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    renderApp();

    await vi.waitFor(() => expect(consoleError).toHaveBeenCalledWith(ACCOUNT_CHECK_FAILED, expect.any(Error)));
    expect(screen.queryByRole('button', { name: /Signed in as/ })).not.toBeInTheDocument();
  });

  test('with a wrong type on a Leaderboard entry, alongside a new key, says the Leaderboard could not be loaded', async () => {
    const entryWithWrongType = { ...leaderboardEntry('Ann'), wins: 'three', isAdmin: false };
    serveLeaderboard([entryWithWrongType as unknown as LeaderboardEntry]);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    renderApp('/leaderboard');

    expect(await screen.findByText("The Leaderboard couldn't be loaded.")).toBeInTheDocument();
  });
});
