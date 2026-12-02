import { me as ann, memberProfile as annProfile } from '@pstephenwille/poker-timer-contracts/fixtures';
import { screen, within } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { requestedUrls, serveMemberProfile, signIn } from '../testing/fake-backend';
import { renderApp } from '../testing/render-app';

const newcomer = { ...ann, username: null, displayName: 'Dee Newcomer', avatarUrl: null };
const newcomerProfile = {
  ...annProfile,
  username: null,
  displayName: newcomer.displayName,
  avatarUrl: null,
  tournamentsPlayed: 0,
  wins: 0,
  winRate: null,
  totalWinnings: 0,
  handBreakdown: [],
};

const statValue = (stats: HTMLElement, label: string) => within(stats).getByText(label).nextElementSibling;

async function openMe() {
  renderApp('/me');

  return screen.findByRole('main');
}

describe('the /me profile', () => {
  test('shows a Member with wins their avatar, names and stats', async () => {
    signIn(ann);
    serveMemberProfile(annProfile);

    const page = await openMe();

    expect(await within(page).findByRole('heading', { name: ann.displayName })).toBeInTheDocument();
    expect(within(page).getByRole('presentation')).toHaveAttribute('src', ann.avatarUrl);
    expect(within(page).getByText('Username: Ann.AllIn')).toBeInTheDocument();
    const stats = await within(page).findByRole('region', { name: 'Stats' });
    expect(statValue(stats, 'Tournaments played')).toHaveTextContent('5');
    expect(statValue(stats, 'Wins')).toHaveTextContent('3');
    expect(statValue(stats, 'Win rate')).toHaveTextContent('60%');
    expect(statValue(stats, 'Total winnings')).toHaveTextContent('$360');
    const handWins = within(page).getByRole('list', { name: 'Wins by Winning Hand' });
    expect(within(handWins).getAllByRole('listitem').map((item) => item.textContent))
      .toEqual(['Full House: 1 win', 'Flush: 2 wins']);
  });

  test("shows a Member who hasn't played no win rate and no wins by Winning Hand", async () => {
    signIn(newcomer);
    serveMemberProfile(newcomerProfile);

    const page = await openMe();

    const stats = await within(page).findByRole('region', { name: 'Stats' });
    expect(within(page).getByRole('heading', { name: newcomer.displayName })).toBeInTheDocument();
    expect(statValue(stats, 'Tournaments played')).toHaveTextContent('0');
    expect(within(stats).queryByText('Win rate')).not.toBeInTheDocument();
    expect(within(page).queryByText('Wins by Winning Hand')).not.toBeInTheDocument();
    expect(within(page).queryByText(/Username/)).not.toBeInTheDocument();
  });

  test('says so, and logs the error, when the stats cannot be loaded', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    signIn(ann);

    const page = await openMe();

    expect(await within(page).findByRole('alert')).toHaveTextContent("Your stats couldn't be loaded.");
    expect(within(page).getByRole('heading', { name: ann.displayName })).toBeInTheDocument();
    expect(consoleError).toHaveBeenCalledWith('The Member profile could not be loaded', expect.any(Error));
  });

  test('offers a signed-out visitor Sign in to register, returning to /me, and shows no profile', async () => {
    const page = await openMe();

    expect(await within(page).findByRole('link', { name: 'Sign in to register' }))
      .toHaveAttribute('href', '/api/auth/login?returnTo=%2Fme');
    expect(within(page).queryByRole('region', { name: 'Stats' })).not.toBeInTheDocument();
    expect(requestedUrls().filter((url) => url.startsWith('/api/members'))).toEqual([]);
  });
});
