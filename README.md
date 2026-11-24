# German Pocket Trainer

Pocket is a German vocabulary trainer that keeps the deck on the phone. There is no account. Reviews use FSRS: you reveal a card, then mark it Again, Hard, Good, or Easy. The interval on the button is the one that is saved.

## Run it

```bash
npm install
npm test
npm run dev
```

Open the local address Vite prints. The app is a PWA: on iPhone, share the page and choose Add to Home Screen. Saved cards open with no network.

## What it does

- 92 built-in words across A1–B2, plus words you add
- Due learning cards, then reviews, then new cards, with a daily cap on new cards
- Sessions of 5, 10, or 20, and Practice more when cards remain
- German to English, English to German, or mixed
- Article, plural, and pattern checks. A miss leaves only Again
- Undo for the last rating
- Session summary that names every card marked Again
- Daily goal, streak, and how many reviews this week were recalled
- Topics, weak-word practice, reminders, and a home-screen badge
- Hear the German after you reveal the answer
- JSON, spreadsheet, or Anki plain-text import, plus a JSON backup
- Article, pattern, and level-check drills that do not change the schedule
- Short grammar notes for articles, word order, and cases

## Phases

1. **Checks on the card.** Article, plural, pattern, and the missed-word summary. Done.
2. **A quieter Today.** Settings live on their own screen. Today shows the last seven days, a short weak-word list, and a link to the full list. Memory can be Fewer, Balanced, or More. A word can be retagged, and one word’s schedule can be reset. Choosing Both gives every word a separate German card and English card.
3. **Sentences you saw.** Paste a German sentence or photograph it. Split the words, confirm the English, and keep the photo. A saved word can be reviewed inside that sentence with one word hidden.
4. **Packs.** Café, Grammar, and an original exam-style starter can be added in one tap. Words already on the phone are skipped. The exam pack is not an official Goethe, telc, or TestDaF list.
5. **Bring words in.** Look up a word when you are online. Import a spreadsheet or Anki plain text as well as JSON. Hear a word into the form. Put words in a collection and practice that collection from Settings.
6. **Sound and shape.** A pronunciation appears when it is known, or when you type one. You can add a second example, split a known compound, attach a picture, and keep your own recording. Unknown pronunciations stay blank.
7. **Drills.** An article round, a pattern round, and a short level check. None of them changes the review schedule. The level check samples every level, says it is not a placement certificate, and can offer a starting range. A reminder names one waiting card, and opening the app afterward starts that card. Short grammar notes cover articles, word order, and cases.
8. **Other devices.** Settings says what is missing. An Apple Watch app needs a Mac. Sync is the JSON backup until there is a server. Generated examples need an API key and would be marked as generated.

## Data

Everything lives in IndexedDB in this browser. Export a backup from the word list before you clear the site data.
