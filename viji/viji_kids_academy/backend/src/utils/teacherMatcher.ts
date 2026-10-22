/**
 * Helper: matchesTeacherName
 * Compares a student's assigned teacher string against a teacher's display name, email, or profile,
 * supporting titles, specializations, case insensitivity, and token-based matching.
 */
export function matchesTeacherName(
  studentTeacherRaw?: string | null,
  currentTeacherNameRaw?: string | null
): boolean {
  if (!currentTeacherNameRaw) return false;
  const tn = currentTeacherNameRaw.trim().toLowerCase();
  if (!tn) return false;

  if (!studentTeacherRaw || !studentTeacherRaw.trim()) {
    // Unassigned students default to the lead director / academy teacher
    return tn.includes('viji') || tn.includes('director') || tn.includes('lead');
  }
  const st = studentTeacherRaw.trim().toLowerCase();

  // Exact match
  if (st === tn) return true;

  // Substring containment in either direction
  if (st.includes(tn) || tn.includes(st)) return true;

  // Stop-words to ignore when tokenizing
  const stopWords = new Set([
    'mrs', 'mr', 'ms', 'miss', 'dr', 'tutor', 'teacher', 'lead',
    'phonics', 'specialist', 'director', 'trainer', 'academy', 'vka',
    'specialist)', '(lead', '(academy', 'lead)', '&', 'and', 'the'
  ]);

  const stTokens = st
    .split(/[\s,()\-._/]+/)
    .map(t => t.trim())
    .filter(t => t.length >= 3 && !stopWords.has(t));

  const tnTokens = tn
    .split(/[\s,()\-._/]+/)
    .map(t => t.trim())
    .filter(t => t.length >= 3 && !stopWords.has(t));

  for (const t1 of stTokens) {
    if (tnTokens.includes(t1) || tn.includes(t1)) return true;
  }
  for (const t2 of tnTokens) {
    if (stTokens.includes(t2) || st.includes(t2)) return true;
  }

  // Common aliases for lead specialist / Viji
  const isVijiTeacher = tn.includes('viji') || tn.includes('director');
  const isVijiStudent = st.includes('viji') || st.includes('lead phonics') || st === 'tutor' || st.includes('director');
  if (isVijiTeacher && isVijiStudent) {
    return true;
  }

  return false;
}
