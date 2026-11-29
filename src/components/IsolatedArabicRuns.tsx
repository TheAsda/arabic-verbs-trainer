/**
 * Bidi isolation for mixed Russian/Arabic strings (spec §6, user story 49).
 *
 * Some UI strings mix Cyrillic with short Arabic fragments inline — the
 * Orthographic Fusion badge («Слияние хамз: أَ + أْ → آ») and the Verb
 * Library search hint («…«кتب» найдёт «كَتَبَ»…»). Rendering those Arabic
 * fragments as bare text inside an LTR paragraph leaves them un-isolated:
 * adjacent Russian punctuation can jump across the RTL run, and the fragments
 * fall back to the UI font instead of Noto Naskh Arabic.
 *
 * `IsolatedArabicRuns` splits the string on maximal Arabic runs and wraps each
 * one in `<span dir="rtl" lang="ar" className="ar">` (`.ar` → `unicode-bidi:
 * isolate` + Naskh). Neutral separators (` + `, ` → `, guillemets) stay in the
 * surrounding LTR flow, so the visual segment order matches the source string
 * exactly — each Arabic fragment is merely protected and font-correct.
 */

const ARABIC_RUN_SPLIT = /([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+)/g;

export function IsolatedArabicRuns({ text }: { text: string }) {
  const parts = text.split(ARABIC_RUN_SPLIT);
  return (
    <>
      {parts.map((part, index) =>
        // Odd indices are the captured Arabic runs (split with a capture group).
        index % 2 === 1 ? (
          <span key={index} dir="rtl" lang="ar" className="ar">
            {part}
          </span>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}

export default IsolatedArabicRuns;
