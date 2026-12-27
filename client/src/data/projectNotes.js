// A key note that starts with a number, such as "94.75% recorded test accuracy".
const FIGURE = /^(\d[\d.,]*\s?[%×x+]?)\s+(.+)$/;

/** A project's key notes from the CMS, split into recorded figures and the rest. */
export function readNotes(project) {
  const notes = project.notes.map(note => { const match = FIGURE.exec(note); return match ? { note, figure: match[1].trim(), label: match[2] } : { note }; });
  return { figures: notes.filter(item => item.figure), facts: notes.filter(item => !item.figure).map(item => item.note) };
}
