import { me as ann, memberProfile as annProfile } from '@pstephenwille/poker-timer-contracts/fixtures';
import { MAX_UPLOAD_BYTES } from '@pstephenwille/poker-timer-contracts';
import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import {
  acceptAvatarRemoval,
  acceptAvatarRemovalThenFailMe,
  acceptUsernameUpdates,
  failPhotoStorage,
  holdUsernameUpdate,
  AVATAR_CONFIRM_URL,
  AVATAR_GRANT_URL,
  AVATAR_MEDIA_ID,
  PHOTO_STORAGE_URL,
  refuseTakenUsername,
  requestedUrls,
  requestsTo,
  serveAvatarUploads,
  serveMemberProfile,
  serveMeInTurn,
  signIn,
} from '../testing/fake-backend';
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

const UPLOADED_AVATAR_URL = 'https://media.example.test/avatars/ann-512.jpg';
const annProcessing = { ...ann, avatarStatus: 'processing' as const };
const annUploaded = { ...ann, avatarStatus: 'uploaded' as const, avatarUrl: UPLOADED_AVATAR_URL };
const newAvatar = new File(['avatar bytes'], 'me.jpg', { type: 'image/jpeg' });

const pageAvatar = (page: HTMLElement) => within(page).getByRole('presentation');
const headerAvatar = () => within(screen.getByRole('button', { name: /^Signed in as / })).getByRole('presentation');
const CHECK_INTERVAL_MILLIS = 1000;
const TAKING_LONGER_MESSAGE = 'Your photo is taking longer than expected. Check back later.';

const waitSeconds = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * CHECK_INTERVAL_MILLIS));

/**
 * Testing Library waits on a real timeout after each query and event, so the timeouts are faked only once /me is
 * open, and from then on the page is changed with fireEvent and checked with vi.waitFor.
 */
async function uploadWithFakeTimers(page: HTMLElement) {
  const field = await within(page).findByLabelText('Change avatar');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  fireEvent.change(field, { target: { files: [newAvatar] } });
  await vi.waitFor(() => within(page).getByText('Processing…'));
}

const meChecks = () => requestsTo('/api/me').filter((init) => !init?.method || init.method === 'GET');
const avatarRequests = () => requestedUrls().filter((url) => url.startsWith('/api/me/avatar') || url === PHOTO_STORAGE_URL);
const filePostedToStorage = () => {
  const body = requestsTo(PHOTO_STORAGE_URL)[0]?.body;
  if (!(body instanceof FormData)) throw new Error('The storage post had no form data');

  return body;
};

describe('changing the avatar on /me', () => {
  test('a JPEG under 10 MB is uploaded and confirmed at once, and the page shows Processing…', async () => {
    const user = userEvent.setup();
    signIn(ann);
    serveMemberProfile(annProfile);
    serveAvatarUploads(annProcessing);
    const page = await openMe();

    await user.upload(await within(page).findByLabelText('Change avatar'), newAvatar);

    expect(await within(page).findByText('Processing…')).toBeInTheDocument();
    expect(requestsTo(AVATAR_GRANT_URL).map((init) => JSON.parse(String(init?.body)))).toEqual([{ contentType: 'image/jpeg' }]);
    expect(filePostedToStorage().get('file')).toBe(newAvatar);
    expect(requestsTo(AVATAR_CONFIRM_URL).map((init) => JSON.parse(String(init?.body)))).toEqual([{ mediaId: AVATAR_MEDIA_ID }]);
  });

  describe('a file that would be refused says why and uploads nothing', () => {
    test('is not an image type the backend accepts', async () => {
      signIn(ann);
      serveMemberProfile(annProfile);
      serveAvatarUploads(annProcessing);
      const page = await openMe();
      const animation = new File(['gif bytes'], 'me.gif', { type: 'image/gif' });

      fireEvent.change(await within(page).findByLabelText('Change avatar'), { target: { files: [animation] } });

      expect(await within(page).findByRole('alert')).toHaveTextContent('The avatar must be a JPEG, PNG, HEIC or WebP image.');
      expect(avatarRequests()).toEqual([]);
    });

    test('is larger than 10 MB', async () => {
      const user = userEvent.setup();
      signIn(ann);
      serveMemberProfile(annProfile);
      serveAvatarUploads(annProcessing);
      const page = await openMe();
      const hugeAvatar = new File(['x'], 'huge.jpg', { type: 'image/jpeg' });
      Object.defineProperty(hugeAvatar, 'size', { value: MAX_UPLOAD_BYTES + 1 });

      await user.upload(await within(page).findByLabelText('Change avatar'), hugeAvatar);

      expect(await within(page).findByRole('alert')).toHaveTextContent('The avatar must be 10 MB or smaller.');
      expect(avatarRequests()).toEqual([]);
    });
  });

  test('checks GET /api/me every second while processing, then shows the new avatar on the page and in the header', async () => {
    serveMeInTurn([ann, annProcessing, annUploaded]);
    serveMemberProfile(annProfile);
    serveAvatarUploads(annProcessing);
    const page = await openMe();
    await uploadWithFakeTimers(page);
    const checksBeforeUpload = meChecks().length;

    await waitSeconds(1);
    expect(within(page).getByText('Processing…')).toBeInTheDocument();
    await waitSeconds(1);

    expect(within(page).queryByText('Processing…')).not.toBeInTheDocument();
    expect(pageAvatar(page)).toHaveAttribute('src', UPLOADED_AVATAR_URL);
    expect(headerAvatar()).toHaveAttribute('src', UPLOADED_AVATAR_URL);
    await waitSeconds(3);
    expect(meChecks().length - checksBeforeUpload).toBe(2);
  });

  test('still processing after 3 seconds stops checking and says the photo is taking longer', async () => {
    serveMeInTurn([ann, annProcessing]);
    serveMemberProfile(annProfile);
    serveAvatarUploads(annProcessing);
    const page = await openMe();
    await uploadWithFakeTimers(page);
    const checksBeforeUpload = meChecks().length;

    await waitSeconds(3);

    expect(within(page).getByText(TAKING_LONGER_MESSAGE)).toBeInTheDocument();
    expect(within(page).queryByText('Processing…')).not.toBeInTheDocument();
    await waitSeconds(5);
    expect(meChecks().length - checksBeforeUpload).toBe(3);
  });

  test('leaving /me while processing stops checking', async () => {
    serveMeInTurn([ann, annProcessing]);
    serveMemberProfile(annProfile);
    serveAvatarUploads(annProcessing);
    const page = await openMe();
    await uploadWithFakeTimers(page);
    const checksBeforeLeaving = meChecks().length;

    fireEvent.click(screen.getByRole('button', { name: 'Signed in as Ann.AllIn' }));
    fireEvent.click(screen.getByRole('link', { name: 'Leaderboard' }));
    await waitSeconds(3);

    expect(meChecks().length).toBe(checksBeforeLeaving);
  });

  test('an upload storage refuses says so, logs the error and keeps the old avatar', async () => {
    const user = userEvent.setup();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    signIn(ann);
    serveMemberProfile(annProfile);
    serveAvatarUploads(annProcessing);
    failPhotoStorage();
    const page = await openMe();

    await user.upload(await within(page).findByLabelText('Change avatar'), newAvatar);

    expect(await within(page).findByRole('alert')).toHaveTextContent("Your avatar couldn't be uploaded. Try again.");
    expect(consoleError).toHaveBeenCalledWith('The avatar could not be uploaded', expect.any(Error));
    expect(pageAvatar(page)).toHaveAttribute('src', ann.avatarUrl);
    expect(requestsTo(AVATAR_CONFIRM_URL)).toEqual([]);
  });

  test('a username saved while processing survives the check that finds the avatar ready', async () => {
    const annRenamed = { ...annProcessing, username: 'Ace.High', displayName: 'Ace.High' };
    serveMeInTurn([ann, annUploaded]);
    serveMemberProfile(annProfile);
    serveAvatarUploads(annProcessing);
    acceptUsernameUpdates(annRenamed);
    const page = await openMe();
    await uploadWithFakeTimers(page);

    const usernameField = within(page).getByRole('textbox', { name: 'Username' });
    fireEvent.change(usernameField, { target: { value: 'Ace.High' } });
    fireEvent.click(within(page).getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => within(page).getByRole('heading', { name: 'Ace.High' }));
    await waitSeconds(1);

    expect(pageAvatar(page)).toHaveAttribute('src', UPLOADED_AVATAR_URL);
    expect(within(page).getByRole('heading', { name: 'Ace.High' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Signed in as Ace.High' })).toBeInTheDocument();
  });
});

describe('going back to the Google avatar on /me', () => {
  test.each([
    { avatarStatus: 'uploaded', isOffered: true, member: annUploaded },
    { avatarStatus: 'google', isOffered: false, member: ann },
    { avatarStatus: 'processing', isOffered: false, member: annProcessing },
  ])('Use Google avatar is offered only when avatarStatus is uploaded: $avatarStatus', async ({ isOffered, member }) => {
    signIn(member);
    serveMemberProfile(annProfile);
    const page = await openMe();

    await within(page).findByLabelText('Change avatar');

    expect(within(page).queryByRole('button', { name: 'Use Google avatar' }) !== null).toBe(isOffered);
  });

  test('pressing Use Google avatar removes the uploaded avatar, and the page and header show the Google avatar', async () => {
    const user = userEvent.setup();
    signIn(annUploaded);
    serveMemberProfile(annProfile);
    acceptAvatarRemoval(ann);
    const page = await openMe();

    await user.click(await within(page).findByRole('button', { name: 'Use Google avatar' }));

    await vi.waitFor(() => expect(pageAvatar(page)).toHaveAttribute('src', ann.avatarUrl));
    expect(headerAvatar()).toHaveAttribute('src', ann.avatarUrl);
    expect(within(page).queryByRole('button', { name: 'Use Google avatar' })).not.toBeInTheDocument();
    expect(requestsTo(AVATAR_CONFIRM_URL).map((init) => init?.method)).toEqual(['DELETE']);
  });

  test('a removal the backend refuses says so, logs the error and keeps the uploaded avatar', async () => {
    const user = userEvent.setup();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    signIn(annUploaded);
    serveMemberProfile(annProfile);
    const page = await openMe();

    await user.click(await within(page).findByRole('button', { name: 'Use Google avatar' }));

    expect(await within(page).findByRole('alert')).toHaveTextContent("Your Google avatar couldn't be restored. Try again.");
    expect(consoleError).toHaveBeenCalledWith('The uploaded avatar could not be removed', expect.any(Error));
    expect(pageAvatar(page)).toHaveAttribute('src', UPLOADED_AVATAR_URL);
    expect(within(page).getByRole('button', { name: 'Use Google avatar' })).toBeEnabled();
  });

  test('a removal whose follow-up check fails still drops the uploaded avatar and asks for a reload', async () => {
    const user = userEvent.setup();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    signIn(annUploaded);
    serveMemberProfile(annProfile);
    const page = await openMe();
    const button = await within(page).findByRole('button', { name: 'Use Google avatar' });
    acceptAvatarRemovalThenFailMe();

    await user.click(button);

    expect(await within(page).findByRole('alert')).toHaveTextContent('Your uploaded avatar was removed. Reload the page to see your Google avatar.');
    expect(consoleError).toHaveBeenCalledWith('Your avatar could not be checked', expect.any(Error));
    expect(within(page).queryByRole('presentation')).not.toBeInTheDocument();
    expect(within(screen.getByRole('button', { name: /^Signed in as / })).queryByRole('presentation')).not.toBeInTheDocument();
    expect(within(page).queryByRole('button', { name: 'Use Google avatar' })).not.toBeInTheDocument();
  });

  test('a username save that answers after the removal keeps the Google avatar', async () => {
    const user = userEvent.setup();
    const annRenamedBeforeRemoval = { ...annUploaded, username: 'Ace.High', displayName: 'Ace.High' };
    signIn(annUploaded);
    serveMemberProfile(annProfile);
    acceptAvatarRemoval(ann);
    const answerUsernameSave = holdUsernameUpdate(annRenamedBeforeRemoval);
    const page = await openMe();

    await user.clear(await within(page).findByRole('textbox', { name: 'Username' }));
    await user.type(within(page).getByRole('textbox', { name: 'Username' }), 'Ace.High');
    await user.click(within(page).getByRole('button', { name: 'Save' }));
    await user.click(within(page).getByRole('button', { name: 'Use Google avatar' }));
    await vi.waitFor(() => expect(pageAvatar(page)).toHaveAttribute('src', ann.avatarUrl));
    answerUsernameSave();

    expect(await within(page).findByRole('heading', { name: 'Ace.High' })).toBeInTheDocument();
    expect(pageAvatar(page)).toHaveAttribute('src', ann.avatarUrl);
    expect(headerAvatar()).toHaveAttribute('src', ann.avatarUrl);
    expect(within(page).queryByRole('button', { name: 'Use Google avatar' })).not.toBeInTheDocument();
  });
});
