"use client";

import { useState, useSyncExternalStore } from "react";
import {
  evaluateLinkUpConsent,
  type LinkUpMode,
} from "@/lib/linkup-consent";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

const INPUT_CLASS =
  "mt-1 h-4 w-4 shrink-0 accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed";

const MODES: readonly { value: LinkUpMode; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "voice", label: "Voice" },
  { value: "video", label: "Video" },
];

export function LinkUpConsentGate() {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [mode, setMode] = useState<LinkUpMode>("text");
  const [microphone, setMicrophone] = useState(false);
  const [camera, setCamera] = useState(false);
  const state = evaluateLinkUpConsent({ mode, microphone, camera });

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Local, illustrative example</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          Choose a room mode and its consent states. The rule being shown is
          narrow: text can open, while microphone and camera do not start until
          the guest turns them on.
        </p>
      </div>
      <div className="grid gap-6 p-5 md:p-6 lg:grid-cols-2">
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="plastic-label m-0 p-0 text-foreground/60">Room mode</legend>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            {MODES.map((option) => (
              <label key={option.value} className="flex min-h-[44px] cursor-pointer items-center gap-2 font-mono text-meta text-foreground/80">
                <input
                  type="radio"
                  name="linkup-mode"
                  value={option.value}
                  checked={mode === option.value}
                  disabled={!hydrated}
                  onChange={() => setMode(option.value)}
                  className={INPUT_CLASS}
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="plastic-label m-0 p-0 text-foreground/60">Media consent</legend>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2 font-mono text-meta text-foreground/80">
              <input
                type="checkbox"
                checked={microphone}
                disabled={!hydrated || mode === "text"}
                onChange={(event) => setMicrophone(event.target.checked)}
                className={INPUT_CLASS}
              />
              Microphone
            </label>
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2 font-mono text-meta text-foreground/80">
              <input
                type="checkbox"
                checked={camera}
                disabled={!hydrated || mode !== "video"}
                onChange={(event) => setCamera(event.target.checked)}
                className={INPUT_CLASS}
              />
              Camera
            </label>
          </div>
        </fieldset>
      </div>
      <div className="border-t border-foreground/10 p-5 md:p-6">
        <p role="status" aria-live="polite" className="plastic-label m-0 text-foreground/75">
          {state.headline}
        </p>
        <p className="m-0 mt-3 max-w-[62ch] font-mono text-meta leading-relaxed text-foreground/70">
          {state.detail}
        </p>
        <ul className="m-0 mt-4 grid list-none gap-2 p-0 font-mono text-meta text-foreground/70 sm:grid-cols-3">
          <li>Room: opens</li>
          <li>Microphone: {state.microphoneStarts ? "starts" : "off"}</li>
          <li>Camera: {state.cameraStarts ? "starts" : "off"}</li>
        </ul>
      </div>
    </div>
  );
}
