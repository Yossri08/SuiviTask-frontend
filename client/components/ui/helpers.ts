export function fmtDate(d?: string) {
  if (!d) return "Sans échéance";
  try {
    return new Date(d).toLocaleDateString();
  } catch {
    return d;
  }
}

export function computeAiScore(t: { priorityScore?: number }) {
  return t.priorityScore ?? 0;
}
