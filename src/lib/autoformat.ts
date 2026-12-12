import {
  applyAutoFormat,
  clearAutoFormat,
  getBaseFontSize,
  readSignature,
  roleOfBlock,
  topBlocks,
} from './editorUtils';
import { hasManualFormatting, learnFormatting, predictFormatting } from './profile';
import type { Prediction, Profile } from './types';

export interface AnalysisResult {
  profile: Profile;
  applied: { block: HTMLElement; prediction: Prediction }[];
  removed: number;
  learned: boolean;
}

/**
 * One pass over the document:
 *  1. keep learned styles consistent with what each block actually is,
 *  2. learn from blocks you formatted by hand,
 *  3. offer learned formatting to freshly created blocks.
 *
 * `fresh` holds blocks created during this session (plus an empty first line);
 * everything that was already on the page is left exactly as it was.
 */
export function analyzeDocument(
  root: HTMLElement,
  profile: Profile,
  learnCache: WeakMap<Element, string>,
  fresh: WeakSet<Element>,
  enabled: boolean,
): AnalysisResult {
  const base = getBaseFontSize(root);
  const blocks = topBlocks(root);
  const applied: AnalysisResult['applied'] = [];
  let working = profile;
  let learned = false;
  let removed = 0;

  blocks.forEach((block, index) => {
    const role = roleOfBlock(block, index);

    if (block.dataset.auto) {
      if (!enabled || role !== block.dataset.auto) {
        clearAutoFormat(block);
        removed += 1;
      } else {
        return;
      }
    }

    const signature = readSignature(block, base);
    const manual = hasManualFormatting(signature);

    if (manual) {
      const fingerprint = [
        role,
        signature.bold,
        signature.underline,
        signature.italic,
        signature.fontSize,
        signature.align,
      ].join('|');
      if (learnCache.get(block) !== fingerprint) {
        learnCache.set(block, fingerprint);
        working = learnFormatting(working, role, signature);
        learned = true;
      }
      return;
    }

    if (!enabled || block.dataset.autoOff) return;
    if (!fresh.has(block)) return;
    if ((block.textContent ?? '').trim().length === 0) return;

    const prediction = predictFormatting(working, role, base);
    if (!prediction || prediction.labels.length === 0) return;

    applyAutoFormat(block, prediction);
    applied.push({ block, prediction });
  });

  return { profile: working, applied, removed, learned };
}
