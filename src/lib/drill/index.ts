/**
 * Unified Drill Session engine — public API barrel (spec §4, ticket 15).
 *
 * Pure TypeScript, no React. Screens (tickets 18/19) wire it up like:
 *
 * ```ts
 * const config = { tags, forms, pronounSubset, pinnedVerbId };
 * const count = countAvailable(allVerbs, config);            // «Доступно форм: N»
 * const pool = buildPool(allVerbs, config);
 * const items = sampleSession(pool, sessionLength);
 * const session = startSession({
 *   items,
 *   verbs: allVerbs,
 *   hooks: { onOutcome: recordOutcome },                     // progress store
 * });
 * // per prompt: recordAnswer / markDontKnow / markPeek → advance
 * // «Завершить»: finishEarly(session) → 'summary' | 'abort'
 * // Mistake Pool: buildMistakePool(allVerbs, mistakePool) + sampleSession(pool, length)
 * ```
 */

export * from './types';
export * from './pool';
export * from './sample';
export * from './session';
