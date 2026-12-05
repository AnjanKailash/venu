// Flashcards with spaced repetition. Pure logic (no DOM) so it can be unit-tested.
// Boxes 0..5. Correct answer moves a card up one box; wrong sends it back to box 0.
// Next review after a correct answer: 1, 3, 7, 14, 30 days. Box 5 = mastered (retired).

import { dayKey, addDays, uid, norm } from "./util.js";

export const INTERVALS = [1, 3, 7, 14, 30];
export const MASTERED = 5;

/** Add a card, or merge into an existing one with the same front (count goes up, due resets to today). */
export function addCard(cards, { kind = "mistake", front, back, why = "", ex = "" }, today = dayKey()) {
  front = String(front || "").trim();
  back = String(back || "").trim();
  if (!front || !back || norm(front) === norm(back)) return { cards, card: null, merged: false };
  const existing = cards.find((c) => norm(c.front) === norm(front));
  if (existing) {
    existing.n = (existing.n || 1) + 1;
    existing.back = back;
    if (why) existing.why = why;
    if (existing.box >= MASTERED) existing.box = 2; // came back: practise again
    existing.due = today;
    return { cards, card: existing, merged: true };
  }
  const card = { id: uid(), kind, front, back, why, ex, box: 0, due: today, n: 1, created: today };
  cards.push(card);
  return { cards, card, merged: false };
}

export function review(card, correct, today = dayKey()) {
  if (correct) {
    card.box = Math.min(MASTERED, (card.box || 0) + 1);
    if (card.box >= MASTERED) {
      card.due = null;
      // Retired cards shrink to wrong -> right only.
      delete card.ex;
      delete card.why;
    } else {
      card.due = addDays(today, INTERVALS[card.box - 1]);
    }
  } else {
    card.box = 0;
    card.due = addDays(today, 1);
  }
  card.last = today;
  return card;
}

export const dueCards = (cards, today = dayKey()) =>
  cards.filter((c) => c.box < MASTERED && c.due && c.due <= today)
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : (b.n || 1) - (a.n || 1)));

export const stats = (cards) => ({
  total: cards.length,
  mastered: cards.filter((c) => c.box >= MASTERED).length,
  learning: cards.filter((c) => c.box < MASTERED).length,
});
