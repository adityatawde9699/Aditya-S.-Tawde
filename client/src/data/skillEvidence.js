// Skills whose name on the site differs from how the projects write it.
const WRITTEN_AS = {
  'Java Swing': ['Swing'],
  'REST APIs': ['REST'],
  'Tesseract OCR': ['Tesseract'],
  'Piper / Kokoro TTS': ['Piper', 'Kokoro'],
  SQL: ['SQL', 'PostgreSQL', 'PostGIS', 'SQLite'],
  // Projects mention Git as a feature, not as evidence of using it.
  Git: [],
};
const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function describe(project) {
  return [project.subtitle, project.categoryDisplay, project.problem, project.system, project.built, project.purpose, ...project.techStack,
    ...(project.notes || []), ...(project.flow || []), ...Object.values(project.caseStudy || {})].filter(Boolean).join('\n');
}

/** The projects whose own text names the skill, so CMS edits keep it current. */
export function projectsUsing(skill, projects) {
  // Single words keep their case: "Room" is the Android library, "room" is not.
  const patterns = (WRITTEN_AS[skill] || skill.split(' / ')).map(name => new RegExp(`(?<![\\w.])${escape(name)}s?(?!\\w)`, /[ -]/.test(name) ? 'i' : ''));
  return projects.filter(project => { const text = describe(project); return patterns.some(pattern => pattern.test(text)); });
}
