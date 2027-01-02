"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  COPY_STATUS_RESET_MS,
  beginCopyAttempt,
  expireCopyStatus,
  initialCopyState,
  resolveCopyFailure,
  resolveCopySuccess,
} from "@/lib/peek-link";
import { trackEvent } from "@/lib/track-event";
import { cn } from "@/lib/utils";

type CopyLinkProps = {
  projectId: string;
  shareUrl: string;
};

function subscribe() {
  return () => {};
}

function getSnapshot() {
  return true;
}

function getServerSnapshot() {
  return false;
}

export function PeekCopyLink({ projectId, shareUrl }: CopyLinkProps) {
  const mounted = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [copy, setCopy] = useState(initialCopyState);
  const copyRef = useRef(copy);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fieldRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  useLayoutEffect(() => {
    if (copy.status !== "manual") return;
    const field = fieldRef.current;
    if (!field) return;
    field.focus({ preventScroll: true });
    field.select();
  }, [copy.status]);

  function clearTimer() {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  function scheduleReset(attempt: number) {
    clearTimer();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      const next = expireCopyStatus(copyRef.current, attempt);
      copyRef.current = next;
      setCopy(next);
    }, COPY_STATUS_RESET_MS);
  }

  function handleCopy() {
    const attempt = copyRef.current.attempt + 1;
    const started = beginCopyAttempt(copyRef.current);
    copyRef.current = started;
    setCopy(started);

    const clipboard =
      typeof navigator !== "undefined" ? navigator.clipboard : undefined;
    if (!clipboard || typeof clipboard.writeText !== "function") {
      clearTimer();
      const failed = resolveCopyFailure(copyRef.current, attempt, shareUrl);
      copyRef.current = failed;
      setCopy(failed);
      return;
    }

    void clipboard.writeText(shareUrl).then(() => {
      if (copyRef.current.attempt !== attempt) return;
      const succeeded = resolveCopySuccess(copyRef.current, attempt);
      copyRef.current = succeeded;
      setCopy(succeeded);
      trackEvent("peek_link_copy", { product: projectId });
      scheduleReset(attempt);
    }).catch(() => {
      if (copyRef.current.attempt !== attempt) return;
      clearTimer();
      const failed = resolveCopyFailure(copyRef.current, attempt, shareUrl);
      copyRef.current = failed;
      setCopy(failed);
    });
  }

  const fieldHidden = mounted && copy.status !== "manual";

  return (
    <div className="peek-copy">
      <div className="peek-copy__row">
        {mounted ? (
          <button type="button" onClick={handleCopy} className="peek-copy__button">
            Copy link
          </button>
        ) : null}
        <p role="status" aria-live="polite" className="peek-copy__status">
          {copy.status === "copied" && "Link copied"}
          {copy.status === "manual" && "Copy failed. Select the link below."}
        </p>
      </div>
      <input
        ref={fieldRef}
        readOnly
        value={shareUrl}
        aria-label="Product page link"
        onFocus={(event) => event.currentTarget.select()}
        className={cn(
          "peek-copy__field",
          fieldHidden && "peek-copy__field--hidden",
        )}
      />
    </div>
  );
}
