---
inclusion: always
---

# Bilingual copy (en-US and es-MX)

Every string a player can read or hear exists in English and in Spanish for
Mexico and Latin America. A string in only one language is a bug.

## Where translations live

- In TypeScript, pass both languages to `tr(english, spanish)` from `src/game/locale.ts`.
  Keep pairs as `[english, spanish]` tuples when copy is stored as data, as in `repairDetails`.
- In `index.html`, put the English text in the element and the Spanish text in `data-es`.
  Put an English `aria-label` with a Spanish `data-es-label`.
- Text written in one language on purpose, such as each option on the language picker, carries a `lang` attribute.
- Run `node scripts/check-locale.mjs` to find markup without a translation. A hook runs it when `index.html` is saved.

## Spanish style

- Address the player as *tú*, never *usted* or *vosotros*.
- Use the vocabulary already in the game:
  - *protoboard* for breadboard
  - *cable* for jumper
  - *fuente* for power supply
  - *zumbador* for buzzer
  - *encargo* for repair call
  - *el bot* for the repair robot
- For keys, follow the nearby copy. Most strings use *Pulsa M*, and some use *Presiona Escape*.
- For choices, prefer *Elige*. Use *Selecciona* for items in a list or a lead on the board.
- Keep units and contact names identical in both languages: 5 V, 330 Ω, 800 mA, B5, C8.
- Write Spanish that reads naturally. Do not translate word for word, and keep it about as long as the English.

## English style

- Use sentence case for buttons and headings.
- Name what the player does and what they see, not the implementation.
