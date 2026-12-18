export type PondDay = "today" | "tomorrow";

export interface PondNote {
  readonly id: string;
  readonly title: string;
  readonly text: string;
}

export interface PondPreviewState {
  readonly library: readonly string[];
  readonly plan: Readonly<Record<PondDay, readonly string[]>>;
  readonly customNotes: readonly PondNote[];
}

export const POND_SAMPLE_NOTES: readonly PondNote[] = [
  {
    id: "capture-before-filing",
    title: "Capture before filing",
    text:
      "A studio note from building Pond: the safe place comes before the perfect place. " +
      "Save the words first; decide what they are for later.",
  },
  {
    id: "plans-allowed-to-move",
    title: "Plans are allowed to move",
    text:
      "A studio note from a changed week: moving a note should lift one card, not copy it, " +
      "lose it, or rewrite why it was kept.",
  },
];

export function pondNoteInState(state: PondPreviewState, noteId: string): PondNote | null {
  return (
    state.customNotes.find((note) => note.id === noteId) ??
    POND_SAMPLE_NOTES.find((note) => note.id === noteId) ??
    null
  );
}

function withoutNote(noteIds: readonly string[], noteId: string): readonly string[] {
  return noteIds.filter((candidate) => candidate !== noteId);
}

function sameNotes(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((noteId, index) => noteId === right[index]);
}

function withPlan(
  state: PondPreviewState,
  day: PondDay,
  noteIds: readonly string[],
): PondPreviewState {
  return {
    library: state.library,
    plan: {
      ...state.plan,
      [day]: noteIds,
    },
    customNotes: state.customNotes,
  };
}

export function createPondPreviewState(): PondPreviewState {
  return {
    library: [],
    plan: {
      today: [],
      tomorrow: [],
    },
    customNotes: [],
  };
}

export function resetPondPreviewState(): PondPreviewState {
  return createPondPreviewState();
}

export function capturePondNote(
  state: PondPreviewState,
  title: string,
  text: string,
): PondPreviewState {
  const trimmedTitle = title.trim();
  const trimmedText = text.trim();
  if (trimmedTitle === "" || trimmedText === "") return state;
  const note: PondNote = {
    id: `visitor-note-${state.customNotes.length + 1}`,
    title: trimmedTitle,
    text: trimmedText,
  };
  return {
    library: [...state.library, note.id],
    plan: state.plan,
    customNotes: [...state.customNotes, note],
  };
}

export function searchPondNotes(state: PondPreviewState, query: string): readonly PondNote[] {
  const notes = state.library.flatMap((noteId) => {
    const note = pondNoteInState(state, noteId);
    return note === null ? [] : [note];
  });
  const needle = query.trim().toLowerCase();
  if (needle === "") return notes;
  return notes.filter((note) =>
    `${note.title} ${note.text}`.toLowerCase().includes(needle),
  );
}

export function savePondNote(state: PondPreviewState, noteId: string): PondPreviewState {
  if (pondNoteInState(state, noteId) === null || state.library.includes(noteId)) return state;
  return {
    library: [...state.library, noteId],
    plan: state.plan,
    customNotes: state.customNotes,
  };
}

export function assignPondNote(
  state: PondPreviewState,
  noteId: string,
  day: PondDay,
): PondPreviewState {
  if (day !== "today" && day !== "tomorrow") return state;
  if (!state.library.includes(noteId)) return state;
  const currentDay = state.plan.today.includes(noteId)
    ? "today"
    : state.plan.tomorrow.includes(noteId)
      ? "tomorrow"
      : null;
  if (currentDay === day) return state;
  const withoutCurrent: PondPreviewState = currentDay === null
    ? state
    : withPlan(state, currentDay, withoutNote(state.plan[currentDay], noteId));
  return withPlan(withoutCurrent, day, [...withoutCurrent.plan[day], noteId]);
}

export function unplanPondNote(state: PondPreviewState, noteId: string): PondPreviewState {
  const today = withoutNote(state.plan.today, noteId);
  const tomorrow = withoutNote(state.plan.tomorrow, noteId);
  if (sameNotes(today, state.plan.today) && sameNotes(tomorrow, state.plan.tomorrow)) return state;
  return {
    library: state.library,
    plan: { today, tomorrow },
    customNotes: state.customNotes,
  };
}

export function pondNoteById(noteId: string): PondNote | null {
  return POND_SAMPLE_NOTES.find((note) => note.id === noteId) ?? null;
}
