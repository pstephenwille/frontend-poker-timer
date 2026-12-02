import { me as ann, memberProfile as annProfile } from '@pstephenwille/poker-timer-contracts/fixtures';
import { screen, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { acceptUsernameUpdates, refuseTakenUsername, requestedUrls, requestsTo, serveMemberProfile, signIn } from '../testing/fake-backend';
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
    expect(within(page).queryByText(/^Username: /)).not.toBeInTheDocument();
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

const usernameUpdates = () => requestsTo('/api/me')
  .filter((init) => init?.method === 'PATCH')
  .map((init) => JSON.parse(String(init?.body)));

async function saveUsername(user: UserEvent, page: HTMLElement, username: string) {
  const usernameField = await within(page).findByRole('textbox', { name: 'Username' });
  await user.clear(usernameField);
  await user.type(usernameField, username);
  await user.click(within(page).getByRole('button', { name: 'Save' }));
}

describe('the username on /me', () => {
  test('saving an available username shows it as the display name on the page and in the header', async () => {
    const user = userEvent.setup();
    signIn(newcomer);
    serveMemberProfile(newcomerProfile);
    acceptUsernameUpdates({ ...newcomer, username: 'Mike.AllIn', displayName: 'Mike.AllIn' });
    const page = await openMe();

    await saveUsername(user, page, 'Mike.AllIn');

    expect(await within(page).findByRole('heading', { name: 'Mike.AllIn' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Signed in as Mike.AllIn' })).toBeInTheDocument();
    expect(usernameUpdates()).toEqual([{ username: 'Mike.AllIn' }]);
  });

  test('saving a username another Member holds says it is taken and keeps what was typed', async () => {
    const user = userEvent.setup();
    signIn(newcomer);
    serveMemberProfile(newcomerProfile);
    refuseTakenUsername();
    const page = await openMe();

    await saveUsername(user, page, 'ann.allin');

    expect(await within(page).findByRole('alert')).toHaveTextContent('That username is taken.');
    expect(within(page).getByRole('textbox', { name: 'Username' })).toHaveValue('ann.allin');
    expect(within(page).getByRole('heading', { name: newcomer.displayName })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Signed in as ${newcomer.displayName}` })).toBeInTheDocument();
  });

  test("saving a username that breaks the rules shows the contracts' rules and sends nothing", async () => {
    const user = userEvent.setup();
    signIn(newcomer);
    serveMemberProfile(newcomerProfile);
    acceptUsernameUpdates({ ...newcomer, username: 'mike..j', displayName: 'mike..j' });
    const page = await openMe();

    await saveUsername(user, page, 'mike..j');

    expect(await within(page).findByRole('alert')).toHaveTextContent(
      'Usernames are 6–30 letters, digits or periods, with no leading, trailing or consecutive periods',
    );
    expect(usernameUpdates()).toEqual([]);
  });

  test('clearing the username goes back to the Google name on the page and in the header', async () => {
    const user = userEvent.setup();
    const googleName = 'Ann Archer';
    signIn(ann);
    serveMemberProfile(annProfile);
    acceptUsernameUpdates({ ...ann, username: null, displayName: googleName });
    const page = await openMe();

    await user.click(await within(page).findByRole('button', { name: 'Clear' }));

    expect(await within(page).findByRole('heading', { name: googleName })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Signed in as ${googleName}` })).toBeInTheDocument();
    expect(within(page).getByRole('textbox', { name: 'Username' })).toHaveValue('');
    expect(within(page).queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
    expect(usernameUpdates()).toEqual([{ username: null }]);
  });
});
