import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateLinkUpConsent } from "../src/lib/linkup-consent.ts";

test("text opens with no media", () => {
  const state = evaluateLinkUpConsent({ mode: "text", microphone: false, camera: false });
  assert.equal(state.roomOpens, true);
  assert.equal(state.microphoneStarts, false);
  assert.equal(state.cameraStarts, false);
});

test("voice and video stay off until their explicit consent", () => {
  assert.equal(
    evaluateLinkUpConsent({ mode: "voice", microphone: false, camera: false }).microphoneStarts,
    false,
  );
  assert.equal(
    evaluateLinkUpConsent({ mode: "voice", microphone: true, camera: false }).microphoneStarts,
    true,
  );
  const video = evaluateLinkUpConsent({ mode: "video", microphone: true, camera: true });
  assert.equal(video.microphoneStarts, true);
  assert.equal(video.cameraStarts, true);
  assert.match(video.detail, /exit stays visible/);
});
