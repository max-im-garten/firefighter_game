# Languages

The game is in English. Other languages need one file each, no change in the code.

## Adding a language

1. `node tools/lang.mjs de Deutsch` writes `lang/de.js` with every text of the game and adds it to `index.html`.
2. Fill in the right-hand side. Empty texts are shown in English, so a half-finished file works.
3. `node tools/lang.mjs` shows what is missing and where `{names}` do not match.
4. Run step 1 again after the game has changed: new texts are added, translations are kept, unused ones move to `old`.

As soon as there is a second language, the options offer the choice. Until the player chooses, the game follows the language of the browser.

## Rules for translators

- Keep `{names}` and `<br>`. The order is free: `'Put the {item:low} back'` can become `'{item:acc} zurücklegen'`.
- `{item:low}` is the word in lower case. For other forms, add them to `forms` in the language file: `"Axt": { "acc": "die Axt", "dat": "der Axt" }`, then use `{item:acc}`. A missing form falls back to the word itself.
- `a|b` are singular and plural. Write as many parts as the language has plural forms, in the order one, few, many, other (Polish: `{n} gwiazdka|{n} gwiazdki|{n} gwiazdek`).
- `{act}`, `{use}`, `{place}` ... in the training texts become "press E" or "tap "Do it"". They are translated once, near the top of the `training.js` part.

## Rules for the code

- Every text the player can see goes through `$t('...')` with a plain text, never a variable. Constant tables (`data.js`, `TRAINING`, `STYLES`) are listed in `Lang.data` instead and need no `$t`.
- Never glue sentences together. Write `$t('Hand {who} to {to}', { who, to })`.
- Never test for words of a text (`text.includes('needs')`), pass a flag.
- `node tests/lang.mjs` shows every screen in a made-up language and fails when a text cannot be translated or does not fit.

## Letters

The pixel font for speech bubbles (`src/font.js`) builds accents by itself (ä, é, ñ, ç, ž ...). Other scripts such as Cyrillic or Greek are taken from the browser font and look rougher. Menus use two web fonts with western European letters; others need the matching font files in `assets/fonts`. Not prepared: languages without spaces between words (line breaks in bubbles) and right-to-left languages.
