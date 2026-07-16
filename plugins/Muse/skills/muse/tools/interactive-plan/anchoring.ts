import { type Anchor, type FeedbackItem } from "./schema";

// Edits elsewhere in a block (a word added or removed upstream of the quote) shift every
// downstream character offset without the quoted text itself having "moved" in any way a
// reviewer would recognize. A fixed drift window absorbs that incidental shift while still
// classifying a quote that resurfaces somewhere unrelated in the block as "moved". The window
// is deliberately generous (a couple of sentences' worth of drift) rather than tied to quote
// length, since small quotes are exactly the ones most likely to sit downstream of an edit.
const OFFSET_TOLERANCE = 40;

/**
 * Re-resolves a single anchor against a block's current text, choosing the occurrence of
 * `anchor.quote` closest to the recorded `startOffset` (the block may contain the quote more
 * than once) and classifying the result:
 * - `exact`: the closest occurrence is within `OFFSET_TOLERANCE` characters of the recorded offset.
 * - `moved`: the quote is present, but only farther away than that.
 * - `orphaned`: the quote is blank/whitespace-only, or is not present in the block text at all.
 *
 * Never throws and never drops the anchor: an orphaned anchor is returned with its original
 * quote/startOffset intact (downgraded status only) so the owning feedback item stays renderable.
 */
export function resolveAnchor(anchor: Anchor, blockText: string): Anchor {
  const quote = anchor.quote;
  if (typeof quote !== "string" || quote.trim().length === 0) {
    return { ...anchor, status: "orphaned" };
  }

  const text = typeof blockText === "string" ? blockText : "";
  const firstIndex = text.indexOf(quote);
  if (firstIndex === -1) return { ...anchor, status: "orphaned" };

  let bestIndex = firstIndex;
  let bestDistance = Math.abs(firstIndex - anchor.startOffset);
  for (let index = text.indexOf(quote, firstIndex + 1); index !== -1; index = text.indexOf(quote, index + 1)) {
    const distance = Math.abs(index - anchor.startOffset);
    if (distance < bestDistance) {
      bestIndex = index;
      bestDistance = distance;
    }
  }

  return {
    ...anchor,
    startOffset: bestIndex,
    status: bestDistance <= OFFSET_TOLERANCE ? "exact" : "moved",
  };
}

/**
 * Re-resolves every anchored feedback item against its block's current text. Items without an
 * anchor pass through unchanged. `blockTextFor` looks up the current rendered text for a
 * blockId, decoupling this from any particular block-source shape (DOM, MdxBlock[], etc.).
 */
export function resolveAnchors(feedback: FeedbackItem[], blockTextFor: (blockId: string) => string): FeedbackItem[] {
  return feedback.map((item) => {
    if (!item.anchor) return item;
    return { ...item, anchor: resolveAnchor(item.anchor, blockTextFor(item.anchor.blockId)) };
  });
}
