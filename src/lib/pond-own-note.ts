import { capturePondNote } from "@/lib/pond-preview";
import type { PondDay, PondNote, PondPreviewState } from "@/lib/pond-preview";

export const OWN_NOTE_TEXT_LIMIT = 2000;

export interface OwnNoteCaptureResult {
  readonly state: PondPreviewState;
  readonly error: string | null;
}

export function captureOwnNote(
  state: PondPreviewState,
  title: string,
  text: string,
): OwnNoteCaptureResult {
  if (title.trim() === "") {
    return { state, error: "Give the note a title first." };
  }
  const trimmedText = text.trim();
  if (trimmedText === "") {
    return { state, error: "Write the note before capturing it." };
  }
  if (trimmedText.length > OWN_NOTE_TEXT_LIMIT) {
    return {
      state,
      error: `Keep the note under ${OWN_NOTE_TEXT_LIMIT} characters.`,
    };
  }
  return { state: capturePondNote(state, title, text), error: null };
}

export function composeOwnNoteSummary(note: PondNote, day: PondDay | null): string {
  if (day === "today") {
    return `“${note.title}” is in your library, planned for Today.`;
  }
  if (day === "tomorrow") {
    return `“${note.title}” is in your library, planned for Tomorrow.`;
  }
  return `“${note.title}” is in your library with no day yet.`;
}
