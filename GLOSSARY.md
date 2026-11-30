# Arabic Verbs Trainer

A Russian-language web application for practicing Modern Standard Arabic (MSA / Фусха) verb conjugations.

## Language

**Conjugation** (`Спряжение`):
The inflected form of an Arabic verb for a specific combination of tense/mood and pronoun.
_Avoid_: Conjunction, declination

**Verb Form** (`Форма глагола`):
One of the three inflection paradigms practiced in v1: Active Past (`прошедшее время`), Active Present (`настоящее время`), and Imperative (`повелительное наклонение`).
_Avoid_: Mode (ambiguous with drill mode)

**Pronoun** (`Местоимение`):
One of the 13 canonical Modern Standard Arabic grammatical persons used in v1 (`هُوَ`, `هِيَ`, `هُمَا` м, `هُمَا` ж, `هُمْ`, `هُنَّ`, `أَنْتَ`, `أَنْتِ`, `أَنْتُمَا`, `أَنْتُمْ`, `أَنْتُنَّ`, `أَنَا`, `نَحْنُ`). Imperative uses only the 5 second-person pronouns.
_Avoid_: Subject, actor

**Harakat** (`Харакаты` / `Огласовки`):
Arabic diacritical marks indicating short vowels, shadda, and sukun (e.g., `خَرَجَ` vs unvocalized `خرج`).
_Avoid_: Accents, vowel letters

**Citation Form** (`Словарная форма`):
The 3rd-person masculine singular Active Past (`هُوَ`) form used as a verb's dictionary entry and display title (e.g., `كَتَبَ`).
_Avoid_: Infinitive, base word

**Root** (`Корень`):
The underlying triliteral or quadriliteral consonantal skeleton of an Arabic verb (e.g., `ك-ت-ب`, `ت-ر-ج-م`).
_Avoid_: Stem, radical string

**Stem** (`Основа`):
A real vocalized verb-base variant used in the middle Morpheme Slot of the Morphological Picker across a verb's conjugations (e.g., `كَتَب` / `كْتُب` for `كَتَبَ`, or `قَال` / `قُل` / `قُول` for `قَالَ`).
_Avoid_: Root, radical

**Measure** (`Порода`):
The classical Arabic morphological verb pattern (Forms I–X, or quadriliteral Form Iq), stored as linguistic metadata rather than a v1 drill tag.
_Avoid_: Conjugation class, verb form (reserved for Past/Present/Imperative)

**Verb Tag** (`Тег глагола`):
A learner-facing Russian category attached to a verb for filtering drill sets (`3 буквы`, `4 буквы`, `исключения`).
_Avoid_: Label, difficulty level

**Input Mode** (`Режим ввода`):
The method a learner uses to submit a conjugation during a drill: either the Morphological Picker (`Конструктор`) or Free-text Typing (`Клавиатура`).
_Avoid_: Drill mode, keyboard mode

**Morphological Picker** (`Конструктор`):
The default 3-slot RTL interactive conjugation builder where the learner assembles a verb form from vocalized Prefix, Stem, and Suffix tiles with a live joined Arabic preview.
_Avoid_: Tile game, word bank

**Morpheme Slot** (`Слот морфемы`):
One of the three structural positions in the Morphological Picker: Prefix (`Приставка`), Stem (`Основа`), and Suffix (`Окончание`).
_Avoid_: Blank, box

**Orthographic Fusion** (`Орфографическое слияние`):
An Arabic spelling rule where joining adjacent morphemes merges characters into a single glyph (e.g., `أَ` + `أْكُل` → `آكُلُ` with alif madda).
_Avoid_: Typo, override

**Drill Session** (`Тренировка`):
A bounded sequence of conjugation questions generated from a selected verb pool (single verb or tag-filtered set), Verb Forms, and a Pronoun Subset, ending with a completion summary.
_Avoid_: Quiz, test, game

**Pronoun Subset** (`Набор местоимений`):
A preset grouping of MSA Pronouns used to scope a Drill Session: `Все 13` (full paradigm), `Основные (8)` (singular + masculine/common plural), or `Единственное число (5)` (singular only).
_Avoid_: Pronoun filter, difficulty tier

**Verb Library** (`Глаголы`):
The browsable, searchable catalog of all 30 curated MSA verbs where learners filter by Verb Tag, inspect Conjugation Tables, or launch a Single-verb Drill.
_Avoid_: Dictionary, word list

**Conjugation Table** (`Таблица спряжения`):
The full reference paradigm for a single verb across Active Past, Active Present, and Imperative grouped by grammatical number (Singular → Dual → Plural), viewable standalone or as a mid-drill overlay.
_Avoid_: Cheat sheet, verb chart

**Mistake Pool** (`Ошибки`):
The cross-session set of Conjugations whose most recent drill outcome was a mistake (wrong answer, «Не знаю», or pre-submit Conjugation Table peek); an item leaves the pool once answered cleanly.
_Avoid_: SRS queue, error log
