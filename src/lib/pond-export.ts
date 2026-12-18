import {
  pondNoteInState,
  type PondNote,
  type PondPreviewState,
} from "@/lib/pond-preview";

export function pondNoteToMarkdown(
  state: PondPreviewState,
  noteId: string,
): string | null {
  const note = pondNoteInState(state, noteId);
  if (note === null) return null;
  const saved = state.library.includes(noteId) ? "yes" : "no";
  const planned = state.plan.today.includes(noteId)
    ? "today"
    : state.plan.tomorrow.includes(noteId)
      ? "tomorrow"
      : "not planned";
  return `# ${note.title}\n\n${note.text}\n\nSaved: ${saved}\nPlanned: ${planned}\n`;
}

export function pondNoteFilename(note: PondNote): string {
  const slug = note.id.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return `pond-note-${slug === "" ? "note" : slug}.md`;
}
