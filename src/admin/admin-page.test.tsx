import { me as ann, members } from '@pstephenwille/poker-timer-contracts/fixtures';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
  acceptMemberAction,
  failMe,
  holdMemberAction,
  refuseMemberAction,
  serveLeaderboard,
  serveMembers,
  signIn,
  signInAsAdmin,
} from '../testing/fake-backend';
import { openAccountMenu } from '../testing/account-menu';
import { renderApp } from '../testing/render-app';

const LEAVING_LOCKED_HINT = 'Pause the game to leave the timer';
const NOT_AN_ADMIN_MESSAGE = 'Only an Admin can see this page';
const [annMember, bob, cal] = members;
const NOT_FOUND = 404;
const FORBIDDEN = 403;

async function findMemberRow(displayName: string) {
  const membersList = await screen.findByRole('list', { name: 'Members' });

  return within(membersList).findByRole('listitem', { name: displayName });
}

describe('the /admin page', () => {
  beforeEach(() => {
    serveLeaderboard([]);
    serveMembers(members);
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
    signInAsAdmin(ann);
  });

  test("the Admin's own row shows no actions", async () => {
    renderApp('/admin');

    const ownRow = await findMemberRow(annMember.displayName);
    expect(within(ownRow).queryByRole('button')).not.toBeInTheDocument();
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
