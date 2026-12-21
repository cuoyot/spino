import { progressFor } from './assessment.js';
import { canTouch, sample } from './flow.js';
import { readingAttempts } from './records.js';
import { variantsFor, readingLevelCount } from './studies.js';

export const pathReading = block => block?.type === 'reading' && !block.quickPractice &&
  (!block.warmupKind || block.warmupKind === 'reading');
export const sourceFor = context => context === 'mobile' ? 'touch' : context === 'midi' ? 'midi' : 'manual';

// Derive the recommendation from the current notebook. Revisiting an easier piece
// must not reset a confirmed milestone. Different input modes keep their evidence.
export function recommendReading(data, source, bpm, history = readingAttempts(data)) {
  const recent = history.filter(a => !a.discarded);
  source ??= recent.at(-1)?.source ?? 'manual';
  const last = recent.findLast(a => a.source === source);
  bpm ??= last?.bpm ?? data.preferences?.practiceDefaults?.reading?.bpm ?? 60;
  let level = last?.level ?? 1;
  if (last) {
    for (let i = readingLevelCount - 1; i >= level; i--) {
      if (progressFor(history, i, source, bpm).confirmed) { level = i + 1; break; }
    }
  }
  // The keyboard is suitable for single-hand drills only. Never skip a
  // two-hand milestone when the next step requires a physical instrument.
  if (source === 'touch' && !canTouch(sample(level))) level = last?.level ?? 1;
  const stats = progressFor(history, level, source, bpm);
  let variant = stats.nextVariant;
  if (source === 'touch' && !canTouch(sample(level, variant))) {
    variant = variantsFor(level).find(v => canTouch(sample(level, v)));
    if (!variant) { level = 1; variant = 'steps'; }
  }
  return { level, variant, source, bpm };
}

export function studySettings(study) {
  const hand = study.windows.R ? study.windows.L ? 'both' : 'right' : 'left';
  return { hand, target: ({C:'C-major', Am:'A-natural', Em:'E-natural', G:'G-major', F:'F-major'})[study.key] };
}

// An unpinned plan follows the student at execution time. Only the active
// copy receives a concrete level, so a reusable routine never freezes it.
export function resolveReadingBlock(block, data, context) {
  if (!pathReading(block)) return block;
  const source = sourceFor(context);
  const { bpm, ...recommended } = recommendReading(data, source);
  const pin = block.readingPath ? { ...block.readingPath, source } : recommended;
  const study = sample(pin.level, pin.variant);
  return { ...block, readingPath:pin, ...studySettings(study),
    bpm:block.readingPath ? block.bpm : bpm, timing:'timed', input:'piano' };
}
