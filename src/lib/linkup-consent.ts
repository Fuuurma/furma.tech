export type LinkUpMode = "text" | "voice" | "video";

export interface LinkUpConsentInput {
  readonly mode: LinkUpMode;
  readonly microphone: boolean;
  readonly camera: boolean;
}

export interface LinkUpConsentState {
  readonly roomOpens: boolean;
  readonly microphoneStarts: boolean;
  readonly cameraStarts: boolean;
  readonly headline: string;
  readonly detail: string;
}

export function evaluateLinkUpConsent(
  input: LinkUpConsentInput,
): LinkUpConsentState {
  const microphoneStarts = input.mode !== "text" && input.microphone;
  const cameraStarts = input.mode === "video" && input.camera;
  if (input.mode === "text") {
    return {
      roomOpens: true,
      microphoneStarts: false,
      cameraStarts: false,
      headline: "Text opens without media consent.",
      detail: "The room can start as text. Microphone and camera stay off.",
    };
  }
  if (input.mode === "voice") {
    return {
      roomOpens: true,
      microphoneStarts,
      cameraStarts: false,
      headline: microphoneStarts
        ? "Voice starts only after microphone consent."
        : "Voice is chosen, but the microphone is still off.",
      detail: microphoneStarts
        ? "The consent choice is explicit and can be withdrawn by leaving the room."
        : "Consent is the gate: nothing media-like starts until the guest turns it on.",
    };
  }
  return {
    roomOpens: true,
    microphoneStarts,
    cameraStarts,
    headline:
      microphoneStarts || cameraStarts
        ? "Video starts only behind the consent chosen."
        : "Video is chosen, but camera and microphone are still off.",
    detail:
      "Each media device has its own consent state; the exit stays visible either way.",
  };
}
