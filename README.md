# Selector de fechas

**Find the dates that work for the whole group.** Create a plan with your group's names, share
the link, and everyone picks their name and marks the days they can or can't make it. The app
ranks the stretches of days where most people are free.

**[Live demo →](https://miguelsandar.github.io/selector-de-fechas/?plan=demo)** (a made-up group; nothing you mark is saved)

![Demo plan: calendar heatmap and the best date windows](assets/screenshot-demo.webp)

I built it for my own group of friends, who used to settle trips through endless WhatsApp polls.
The UI is in Spanish and English, picked from the browser's language.

## Features

- **No sign-up.** Whoever creates the plan types in the group's names. Everyone else opens
  the link, taps their name and starts marking; anyone missing can add themselves.
- **Click or drag to mark** days as *can*, *can't* or clear; dragging fills every day in between.
- **Quick marking**: one button marks every unmarked day as *can* (a *can't* is kept), and each
  calendar row has a button that marks the whole week.
- **The creator owns the plan**: only the person who made the plan can change its name and dates.
  Everyone else sees them locked, with a note to ask the creator.
- **No repeated names**: two people can't share a name, so nobody ends up marking someone else's days.
- **Group heatmap**: each day shows how many people can make it (`6/9`).
- **Best windows**: for a trip of *N* days, the top 6 windows by how many people can make the whole trip.
- **Real-time sync** between everyone who has the plan open (Firestore listeners).
- **Aggregated by design**: you see how many people can make each day, not who.
- **Runs without a backend too**: if Firebase isn't configured, plans are kept in `localStorage`.
- Spanish and English, mobile-first layout, JSON export.

## How the ranking works

For a trip of *L* days, the app slides a window of *L* days over the date range. A person counts
for a window only if they marked **every** day in it as *can*: a single *can't* (a wedding, an
exam) rules them out of the whole trip, not just that day.

Windows are sorted by how many people can make the whole trip, then by how few are ruled out
(the rest haven't marked every day yet, so they may still join), then by date.
Everything is computed in the browser; the backend only stores the raw marks.

## Tech

- Vanilla JavaScript (ES modules), HTML and CSS: no framework and no build step.
- [Cloud Firestore](https://firebase.google.com/docs/firestore) for storage and live updates,
  loaded from Google's CDN.
- [Security rules](firestore.rules) instead of a server: plans can't be listed, so each one is
  only reachable through its link, and every write is checked for shape and size.
- Hosted on GitHub Pages.

```
index.html          markup
styles.css          styles
app.js              UI, ranking and interactions
datepicker.js       date picker in the app's style
dates.js            date helpers
i18n.js             Spanish and English text
store.js            data layer: Firestore, localStorage and the in-memory demo
firebase-config.js  Firebase web config (null = local mode)
firestore.rules     Firestore security rules
```

Data model:

```
plans/{planId}                { title, startDate, endDate, tripLength }
plans/{planId}/people/{id}    { name, days: { "2027-07-19": "yes" | "no", ... } }
```

## Run it locally

```bash
python3 -m http.server 5173
```

Then open <http://localhost:5173>. With `firebaseConfig = null` it runs fully in the browser.

## Use your own Firebase project

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com) and add a
   **Firestore** database in production mode.
2. Paste the contents of [`firestore.rules`](firestore.rules) into *Firestore → Rules* and publish.
3. Register a web app (*Project settings → Your apps*) and copy its `firebaseConfig` object into
   [`firebase-config.js`](firebase-config.js). These values identify the project; they are not
   secrets, and access is governed by the rules.

## History

The first version (summer 2026) had the names of my friends hard-coded and stored the data in a
free Supabase project, which was paused after a few weeks without use. Version 2 lets anyone
create a plan with their own group, moves storage to Firestore and adds the demo plan.

## License

[MIT](LICENSE)
