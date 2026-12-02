import type { Me } from '@pstephenwille/poker-timer-contracts';
import { useEffect, useState } from 'react';
import { ACCEPTED_IMAGE_TYPES, imageProblem } from '../media/image-upload';
import { uploadAvatar } from './avatar-api';
import { useReplaceMe } from './current-member';
import { fetchMe } from './me-api';

const AVATAR_UPLOAD_FAILED_MESSAGE = "Your avatar couldn't be uploaded. Try again.";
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

/**
 * The backend can leave an avatar "processing" for good when processing fails, so checks stop after
 * MAX_PROCESSING_CHECKS (Decision 86). Each confirmed upload starts a new round of checks.
 */
function useCheckWhileProcessing(isProcessing: boolean, uploadRound: number) {
  const replaceMe = useReplaceMe();
  const [roundThatTookTooLong, setRoundThatTookTooLong] = useState<number | null>(null);

  useEffect(function checkEverySecondWhileProcessing() {
    if (!isProcessing) return;
    let isWatching = true;
    let checkTimer: ReturnType<typeof setTimeout>;

    const checkAfterAnInterval = (checksMade: number) => {
      checkTimer = setTimeout(async () => {
        const latestMe = await fetchLatestMe();
        if (!isWatching) return;
        if (latestMe) replaceMe(latestMe);
        if (latestMe && latestMe.avatarStatus !== 'processing') return;
        const checksSoFar = checksMade + 1;
        if (checksSoFar < MAX_PROCESSING_CHECKS) {
          checkAfterAnInterval(checksSoFar);
        } else {
          setRoundThatTookTooLong(uploadRound);
        }
      }, PROCESSING_CHECK_INTERVAL_MILLIS);
    };
    checkAfterAnInterval(0);

    return () => {
      isWatching = false;
      clearTimeout(checkTimer);
    };
  }, [isProcessing, uploadRound, replaceMe]);

  return roundThatTookTooLong === uploadRound;
}

export function AvatarChanger({ me }: { me: Me }) {
  const replaceMe = useReplaceMe();
  const [problem, setProblem] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadRound, setUploadRound] = useState(0);
  const isProcessing = me.avatarStatus === 'processing';
  const hasTakenTooLong = useCheckWhileProcessing(isProcessing, uploadRound);

  const upload = async (avatar: File) => {
    setIsUploading(true);
    try {
      replaceMe(await uploadAvatar(avatar));
      setUploadRound((previousRound) => previousRound + 1);
    } catch (error) {
      console.error('The avatar could not be uploaded', error);
      setProblem(AVATAR_UPLOAD_FAILED_MESSAGE);
    } finally {
      setIsUploading(false);
    }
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
          disabled={isUploading}
          onChange={(event) => {
            void changeAvatar(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </label>
      {problem && <p role="alert" className="me-avatar-problem">{problem}</p>}
      {isProcessing && <p role="status">{hasTakenTooLong ? TAKING_LONGER_MESSAGE : 'Processing…'}</p>}
    </div>
  );
}
