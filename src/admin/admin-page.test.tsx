import { me as ann } from '@pstephenwille/poker-timer-contracts/fixtures';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { failMe, serveLeaderboard, signIn, signInAsAdmin } from '../testing/fake-backend';
import { openAccountMenu } from '../testing/account-menu';
import { renderApp } from '../testing/render-app';

const LEAVING_LOCKED_HINT = 'Pause the game to leave the timer';
const NOT_AN_ADMIN_MESSAGE = 'Only an Admin can see this page';

describe('the /admin page', () => {
  beforeEach(() => {
    serveLeaderboard([]);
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
