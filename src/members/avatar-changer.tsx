import type { Me } from '@pstephenwille/poker-timer-contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ACCEPTED_IMAGE_TYPES, imageProblem } from '../media/image-upload';
import { removeAvatar, uploadAvatar } from './avatar-api';
import { useReplaceMe } from './current-member';
import { fetchMe } from './me-api';

const AVATAR_UPLOAD_FAILED_MESSAGE = "Your avatar couldn't be uploaded. Try again.";
const AVATAR_REMOVAL_FAILED_MESSAGE = "Your Google avatar couldn't be restored. Try again.";
const RELOAD_FOR_GOOGLE_AVATAR_MESSAGE = 'Your uploaded avatar was removed. Reload the page to see your Google avatar.';
const UNKNOWN_GOOGLE_AVATAR = { avatarUrl: null, avatarStatus: 'google' } as const;

type OwnAvatar = Pick<Me, 'avatarUrl' | 'avatarStatus'>;
const PROCESSING_CHECK_INTERVAL_MILLIS = 1000;
const MAX_PROCESSING_CHECKS = 3;
const TAKING_LONGER_MESSAGE = 'Your photo is taking longer than expected. Check back later.';

async function fetchLatestMe() {
  try {
    return await fetchMe();
  } catch (error) {
    console.error('Your avatar could not be checked', error);

    return null;
  }
}

/** An avatar answer may be older than a username saved meanwhile, so only its avatar replaces the latest Me. */
function useReplaceAvatar(me: Me) {
  const replaceMe = useReplaceMe();
  const latestMeRef = useRef(me);

  useEffect(function rememberLatestMe() {
    latestMeRef.current = me;
  });

  return useCallback(({ avatarUrl, avatarStatus }: OwnAvatar) => {
    replaceMe({ ...latestMeRef.current, avatarUrl, avatarStatus });
  }, [replaceMe]);
}

/**
 * The backend can leave an avatar "processing" for good when processing fails, so checks stop after
 * MAX_PROCESSING_CHECKS (Decision 86). A check's avatar is taken only once processing is over, since the signed URL
 * differs on every answer. A new upload cancels the checks in flight, so a late answer about the previous avatar
 * can't replace the new one.
 */
function useCheckWhileProcessing(me: Me, checkRound: number, replaceAvatar: (avatar: OwnAvatar) => void) {
  const [roundThatTookTooLong, setRoundThatTookTooLong] = useState<number | null>(null);
  const checkGenerationRef = useRef(0);
  const isProcessing = me.avatarStatus === 'processing';

  useEffect(function checkEverySecondWhileProcessing() {
    if (!isProcessing) return;
    checkGenerationRef.current += 1;
    const generation = checkGenerationRef.current;
    let checkTimer: ReturnType<typeof setTimeout>;

    const checkAfterAnInterval = (checksMade: number) => {
      checkTimer = setTimeout(async () => {
        const checkedMe = await fetchLatestMe();
        if (checkGenerationRef.current !== generation) return;
        if (checkedMe && checkedMe.avatarStatus !== 'processing') {
          replaceAvatar(checkedMe);

          return;
        }
        const checksSoFar = checksMade + 1;
        if (checksSoFar < MAX_PROCESSING_CHECKS) {
          checkAfterAnInterval(checksSoFar);
        } else {
          setRoundThatTookTooLong(checkRound);
        }
      }, PROCESSING_CHECK_INTERVAL_MILLIS);
    };
    checkAfterAnInterval(0);

    return () => {
      checkGenerationRef.current += 1;
      clearTimeout(checkTimer);
    };
  }, [isProcessing, checkRound, replaceAvatar]);

  const cancelChecks = () => {
    checkGenerationRef.current += 1;
  };

  return { hasTakenTooLong: roundThatTookTooLong === checkRound, cancelChecks };
}

export function AvatarChanger({ me }: { me: Me }) {
  const replaceMe = useReplaceMe();
  const replaceAvatar = useReplaceAvatar(me);
  const [problem, setProblem] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [checkRound, setCheckRound] = useState(0);
  const isProcessing = me.avatarStatus === 'processing';
  const hasUploadedAvatar = me.avatarStatus === 'uploaded';
  const { hasTakenTooLong, cancelChecks } = useCheckWhileProcessing(me, checkRound, replaceAvatar);

  const upload = async (avatar: File) => {
    setIsUploading(true);
    cancelChecks();
    try {
      replaceMe(await uploadAvatar(avatar));
    } catch (error) {
      console.error('The avatar could not be uploaded', error);
      setProblem(AVATAR_UPLOAD_FAILED_MESSAGE);
    } finally {
      setIsUploading(false);
      setCheckRound((previousRound) => previousRound + 1);
    }
  };

  const showGoogleAvatar = async () => {
    const checkedMe = await fetchLatestMe();
    if (checkedMe) {
      replaceAvatar(checkedMe);

      return;
    }
    replaceAvatar(UNKNOWN_GOOGLE_AVATAR);
    setProblem(RELOAD_FOR_GOOGLE_AVATAR_MESSAGE);
  };

  const restoreGoogleAvatar = async () => {
    setProblem(null);
    setIsRemoving(true);
    try {
      await removeAvatar();
    } catch (error) {
      console.error('The uploaded avatar could not be removed', error);
      setProblem(AVATAR_REMOVAL_FAILED_MESSAGE);
      setIsRemoving(false);

      return;
    }
    await showGoogleAvatar();
    setIsRemoving(false);
  };

  const changeAvatar = async (avatar: File | undefined) => {
    if (!avatar) return;
    const avatarProblem = imageProblem(avatar, 'avatar');
    setProblem(avatarProblem);
    if (!avatarProblem) await upload(avatar);
  };

  return (
    <div className="me-avatar-changer">
      <label>
        Change avatar
        <input
          type="file"
          accept={ACCEPTED_IMAGE_TYPES}
          disabled={isUploading || isRemoving}
          onChange={(event) => {
            void changeAvatar(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </label>
      {hasUploadedAvatar && (
        <button type="button" disabled={isUploading || isRemoving} onClick={() => void restoreGoogleAvatar()}>
          Use Google avatar
        </button>
      )}
      {problem && <p role="alert" className="me-avatar-problem">{problem}</p>}
      {isProcessing && <p role="status">{hasTakenTooLong ? TAKING_LONGER_MESSAGE : 'Processing…'}</p>}
    </div>
  );
}
