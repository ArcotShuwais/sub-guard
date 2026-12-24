# Sub Guard

A small, local-first tracker for free trials and subscriptions. It shows what
renews next, warns you before a trial turns into a charge, and ranks what costs
you the most each month so you know what to cancel first.

Built for the Freebuff "Project of the Week" contest (theme: EVERYDAY).

Live app: <https://arcotshuwais.github.io/sub-guard/>

## What it does

- **Three tabs**: Home (ring, mascot, trial warnings, wasted money, totals),
  Renews (next 30 days and the cancel list) and All (entries, filters, data
  buttons).
- **Spend ring with your own budget**: the arc shows this month's spend against
  a monthly budget. Tap the ring or the budget pill to set any amount in rupees.
  ₹2,000 is the default and the value is saved on the device. The ring and the
  amber/red warning follow the amount you set.
- **Mascot**: a small character sits above the ring. It is calm in mint, worried
  in amber when a trial is near or the budget passes 80%, and alarmed with a
  sweat drop when a charge is due or the budget is used up.
- **Trial warnings**: a loud amber card for any trial that ends in 2 days or
  less, with one-tap "I cancelled it" and "Add to calendar".
- **Quick add**: paste a payment SMS or email line such as `Netflix ₹649/month`
  or `Spotify free trial ends 3 Jan 2027`. The form fills in name, price, cycle
  and date. The same parser runs on text shared to the app from other apps.
- Edit, mark cancelled / reactivate, delete (with a confirm tap), filter by
  All / Active / Trials / Cancelled.
- Totals per month and per year, active count, running trials. Money numbers
  count up on load, and the ring glides to a new value.
- **Wasted money**: a running total of active items you marked as unused.
- **Cancel list**: active items ranked by cost per month, highest first.
- **Notifications**: a switch on Home asks for permission and shows the state
  (on, blocked, not supported). It reminds you about a trial ending in 2 days
  or a charge today, once a day. A daily background check is registered when
  the browser offers Periodic Background Sync.
- **Alert sounds**: four tones (Chime, Ping, Bell, Knock) plus Silent, made in
  the app with the Web Audio API. No audio files and no network. A picker in the
  app sheet plays a preview, saves the choice on the device, and has a Test
  button. You can also pick one audio file from the phone (up to 5 MB). It is
  kept in IndexedDB and played as audio only, through an audio element at full
  volume. The chosen sound plays when a reminder fires.
- **Calendar export**: "Add to calendar" downloads a `.ics` file with a reminder
  one day before the trial end or charge date.
- **Installable app**: web app manifest, icons, and a service worker that keeps
  the app shell for offline use. The manifest also takes shared text.
- Autosave to `localStorage`, sample data on first open, and a dark "Glass
  Fintech" look: deep navy background with a purple and teal glow, frosted
  rounded cards, mint green numbers and a glowing amber warning. Motion is soft
  and turns off when the phone asks for reduced motion.

## Privacy

- Entries, your budget and your sound stay in this browser on this device.
  Nothing is sent to a server.
- No account, no sign-in, no ads, no analytics, no tracking.
- No third-party scripts, fonts, images or audio. Tones are synthesised on the
  device and the app uses the phone's own font.
- `index.html` sets a Content-Security-Policy that allows only files from this
  site (`self`). The one exception is a `blob:` URL for audio you added, which
  the browser makes from the file on this device.
- User text is rendered as text by React, never as HTML. Names are capped at 60
  characters. An audio file is only played, never run.
- Clearing the site's data erases every entry, your budget and your sound.

## Run it

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

## Build

```bash
npm run build
npm run preview
```

`npm run build` first runs `scripts/make-icons.mjs`, which draws the 192 and 512
app icons from code, then runs the type check and Vite.

## Deploy

Pushes to `main` run `.github/workflows/pages.yml`. The workflow builds the app
with `base` set to `/sub-guard/` and deploys `dist` to GitHub Pages. Turn on
Pages with "GitHub Actions" as the source in the repository settings.

## Stack

Vite + React + TypeScript + Tailwind CSS v4. No runtime dependencies beyond
React.

## Notes

- Monthly cost is normalised: weekly × 52 ÷ 12, monthly as is, yearly ÷ 12.
- Prices are in Indian rupees (₹) and use the `en-IN` number format.
- The monthly budget is a label, not a bank limit. It is saved under
  `subguard.budget` and can be any amount from ₹100 to ₹10,00,000.
- Reminders need the app installed and notifications allowed. Without a server
  there is no push while the app is closed and the phone has no background
  sync. The calendar file covers that case.
- A custom alert sound is kept in IndexedDB. If the phone cannot play that file,
  the app says why and keeps the choice; it does not switch to a built-in tone.
