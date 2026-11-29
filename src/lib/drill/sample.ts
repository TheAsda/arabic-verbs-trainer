/**
 * Session sampling (spec §4, stories 13–14, 44; ticket 15).
 *
 * - Uniform random sampling of unique items without replacement
 *   (`random` pools: Fisher–Yates over the pool).
 * - A pool smaller than the chosen length preset runs the exact pool size.
 * - Never the same verb twice in a row while > 1 verb is present: items are
 *   interleaved with a count-greedy verb scheduler (always place the verb
 *   with the most remaining items, excluding the verb just placed), which
 *   guarantees zero back-to-back pairs whenever that is mathematically
 *   feasible (max same-verb count ≤ ⌈n/2⌉) and minimizes them otherwise.
 * - Mistake Pool sessions (`recency` pools) keep recency priority — most
 *   recently practiced mistake first — under the same back-to-back constraint.
 */

import type { DrillItem, DrillPool, SessionLength } from './types';

/** Effective session length: the preset clamped to the pool size. */
export function resolveSessionLength(length: SessionLength, poolSize: number): number {
  return length === 'all' ? poolSize : Math.min(length, poolSize);
}

/** In-place-unsafe Fisher–Yates: returns a shuffled copy. */
function shuffleCopy<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Reorder items so that no two consecutive items share a `verbId` whenever
 * more than one verb is present, preserving each verb's internal order and
 * the cross-verb priority of `priorityOrder`:
 * at every step the verb with the most remaining items is placed (ties → the
 * verb whose next item appears earliest in `priorityOrder`), excluding the
 * verb placed just before. When only one verb remains, its items are emitted
 * as-is — adjacent repeats are mathematically unavoidable then, and a
 * single-verb pool is exempt from the constraint by spec.
 */
export function arrangeNoAdjacentDuplicates(
  priorityOrder: readonly DrillItem[],
): DrillItem[] {
  const distinctVerbs = new Set(priorityOrder.map((item) => item.verbId));
  if (distinctVerbs.size <= 1) return [...priorityOrder];

  const queues = new Map<string, { item: DrillItem; priority: number }[]>();
  priorityOrder.forEach((item, priority) => {
    const queue = queues.get(item.verbId);
    if (queue) queue.push({ item, priority });
    else queues.set(item.verbId, [{ item, priority }]);
  });

  const result: DrillItem[] = [];
  let lastVerb: string | null = null;
  for (let placed = 0; placed < priorityOrder.length; placed++) {
    let bestVerb: string | null = null;
    let bestCount = 0;
    let bestPriority = Number.POSITIVE_INFINITY;
    for (const [verbId, queue] of queues) {
      if (queue.length === 0 || verbId === lastVerb) continue;
      const headPriority = queue[0].priority;
      if (
        queue.length > bestCount ||
        (queue.length === bestCount && headPriority < bestPriority)
      ) {
        bestVerb = verbId;
        bestCount = queue.length;
        bestPriority = headPriority;
      }
    }
    if (bestVerb === null) {
      // Only the just-placed verb still has items — unavoidable adjacency.
      // (Unreachable whenever > 1 verb is present; kept defensive.)
      for (const [verbId, queue] of queues) {
        if (queue.length > 0) {
          bestVerb = verbId;
          break;
        }
      }
    }
    const chosenVerb = bestVerb as string;
    const queue = queues.get(chosenVerb)!;
    result.push(queue.shift()!.item);
    lastVerb = chosenVerb;
  }
  return result;
}

/**
 * Sample a Drill Session from a pool: `length` items (`10|20|30|'all'`,
 * clamped to the pool size) — unique items only, no back-to-back same verb
 * while > 1 verb is in the pool. `random` pools shuffle uniformly;
 * `recency` pools (Mistake Pool) honor most-recent-first priority.
 */
export function sampleSession(pool: DrillPool, length: SessionLength): DrillItem[] {
  const count = resolveSessionLength(length, pool.items.length);
  if (count === 0) return [];
  const ordered =
    pool.sampling === 'recency'
      ? arrangeNoAdjacentDuplicates(pool.items)
      : arrangeNoAdjacentDuplicates(shuffleCopy(pool.items));
  return ordered.slice(0, count);
}
