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
- **Group heatmap**: each day shows how many people can make it (`6/9`).
- **Best windows**: for a trip of *N* days, every window in the range gets a score and the top 6 are listed.
- **Real-time sync** between everyone who has the plan open (Firestore listeners).
- **Aggregated by design**: you see how many people can make each day, not who.
- **Runs without a backend too**: if Firebase isn't configured, plans are kept in `localStorage`.
- Spanish and English, mobile-first layout, JSON export.

## How the ranking works

For a date range of *D* days, a trip length *L* and *P* people, the app slides a window of *L*
days over the range and scores each one as

```
score = (number of "can" marks inside the window) / (P × L)
```

Windows are sorted by score, then by average attendance, then by date. Each card also counts how
many people can make **every** day of the window, which is usually what decides the trip.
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
