/**
 * `Огласовки` toggle — the Conjugation Table switch between vocalized and
 * unvocalized Arabic cells (spec §4, user story 41).
 *
 * Bound to the persisted `showHarakatInTable` pref (`avt:prefs`, ON by
 * default) so the standalone table page (`#/verbs/:id`) and the drill peek
 * overlay always agree and the choice survives reloads. ON = vocalized.
 */

import { usePrefs } from '../../store/prefs';

export function HarakatToggle({ className = '' }: { className?: string }) {
  const { prefs, setShowHarakatInTable } = usePrefs();
  const checked = prefs.showHarakatInTable;

  return (
    <label
      className={`inline-flex min-h-11 cursor-pointer select-none items-center gap-2.5 text-sm font-medium text-ink ${className}`}
    >
      {/* Input first so the `peer-checked:` variants below can style the switch. */}
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => setShowHarakatInTable(event.target.checked)}
        className="peer sr-only"
        aria-label="Огласовки"
      />
      <span
        aria-hidden="true"
        className="relative h-6 w-10 shrink-0 rounded-full border border-border-strong bg-surface-muted transition-colors peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
      >
        <span className="absolute top-1/2 h-[18px] w-[18px] -translate-y-1/2 rounded-full bg-surface shadow-sm transition-all start-[2px] peer-checked:start-[20px]" />
      </span>
      <span>Огласовки</span>
    </label>
  );
}
