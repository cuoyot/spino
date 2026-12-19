const REVIEW_KEY = 'spino.practice-review.v1';

const played = session => !session.manual && session.elapsedMs > 0 && session.date;

export async function requestPracticeReview({ saved, sessions, storage, notebook, ready, request }) {
  // Use the local dates recorded at practice time, independent of scores or feedback.
  try {
    if (!played(saved) || !ready() || storage.getItem(REVIEW_KEY)) return;
    const days = new Set();
    for (const session of sessions) {
      if (played(session)) days.add(session.date);
      if (days.size === 3) break;
    }
    if (days.size < 3) return;
    const source = await notebook.playInstallSource();
    if (source.installedByPlay !== true || !ready() || storage.getItem(REVIEW_KEY)) return;

    // Play owns the quota and cannot tell us whether a card appeared. Only try once.
    storage.setItem(REVIEW_KEY, 'requested');
    await request();
  } catch {
    // A missing installer, unavailable storage or a failed review must not affect a save.
  }
}
