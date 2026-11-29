import { Navigate, NavLink, Route, Routes, useParams } from 'react-router-dom'
import { PlaceholderPage } from './components/PlaceholderPage'
import { PrefsProvider } from './store/prefs'
import { ProgressProvider } from './store/progress'

/**
 * Header tabs are 44px+ touch targets (min-h-11) with accent styling on the
 * active tab (spec §1, §6). `/verbs` stays active on `#/verbs/:id` so the
 * Глаголы tab owns the whole library subtree; `/` uses `end` so it only
 * matches the drill home.
 */
function tabClassName({ isActive }: { isActive: boolean }) {
  return [
    'inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-4',
    'text-sm font-medium transition-colors',
    isActive
      ? 'bg-accent-tint text-accent'
      : 'text-ink-muted hover:bg-surface-muted hover:text-ink',
  ].join(' ')
}

function DrillPlaceholder() {
  return (
    <PlaceholderPage
      title="Тренировка"
      description="Здесь появятся настройка тренировки и конструктор спряжений (Приставка → Основа → Окончание)."
      arabicSample="كَتَبَ"
    />
  )
}

function VerbLibraryPlaceholder() {
  return (
    <PlaceholderPage
      title="Библиотека глаголов"
      description="Каталог из 30 глаголов с тегами «3 буквы», «4 буквы», «исключения», поиском и прогрессом."
    />
  )
}

function ConjugationTablePlaceholder() {
  const { id } = useParams<{ id: string }>()
  return (
    <PlaceholderPage
      title="Таблица спряжения"
      description={`Полная парадигма глагола «${id ?? ''}» по формам: прошедшее, настоящее, повелительное.`}
    />
  )
}

/**
 * Mount-level state providers (spec §5). Screens consume `usePrefs()` /
 * `useProgress()`; the providers own nothing but persisted state.
 */
export default function App() {
  return (
    <PrefsProvider>
      <ProgressProvider>
        <AppShell />
      </ProgressProvider>
    </PrefsProvider>
  )
}

function AppShell() {
  return (
    <div className="flex min-h-svh flex-col bg-canvas">
      {/* Single-row 56px sticky header (spec §1) */}
      <header className="sticky top-0 z-40 border-b border-border bg-surface">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4">
          <div className="flex min-h-11 items-center gap-2.5">
            <img src="./icon.svg" alt="" width={28} height={28} className="h-7 w-7" />
            <span className="hidden text-sm font-semibold text-ink sm:inline">
              Тренажёр арабских глаголов
            </span>
          </div>
          <nav aria-label="Основная навигация" className="flex items-center gap-1">
            <NavLink to="/" end className={tabClassName}>
              Тренировка
            </NavLink>
            <NavLink to="/verbs" className={tabClassName}>
              Глаголы
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-8">
        <Routes>
          <Route path="/" element={<DrillPlaceholder />} />
          <Route path="/verbs" element={<VerbLibraryPlaceholder />} />
          <Route path="/verbs/:id" element={<ConjugationTablePlaceholder />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  )
}
