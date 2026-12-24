# Sub Guard

A small, local-first tracker for free trials and subscriptions. It shows what
renews next, warns you before a trial turns into a charge, and ranks what costs
you the most each month so you know what to cancel first.

Built for the Freebuff "Project of the Week" contest (theme: EVERYDAY).

Live app: <https://arcotshuwais.github.io/sub-guard/>

## What it does

- Add a subscription or trial: name, price (₹), billing cycle (weekly / monthly /
  yearly), next renewal date, and a free trial switch with a trial end date.
- **Spend ring**: an arc chart at the top shows this month's spend against a
  ₹2,000 soft budget, with the exact amount under it.
- Dashboard totals: cost per month and per year, active count, and running trial
  count. Cancelled entries stop counting.
- **Renews next**: everything due in the next 30 days, sorted by date.
- **Trial warnings**: a loud amber card for any trial that ends in 2 days or
  less, with the exact date and one-tap "I cancelled it".
- **Cancel list**: active items ranked by cost per month, highest first.
- **Wasted money**: a running total of active items you marked as unused.
- Edit, mark cancelled / reactivate, and delete (with a confirm tap).
- Autosave to `localStorage`, sample data on first open, and a dark "Glass
  Fintech" look: deep navy background with a purple and teal glow, frosted
  rounded cards, mint green numbers and a glowing amber warning.

No accounts, no backend, no API keys. All data stays in the browser on the
device.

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

## Deploy

Pushes to `main` run `.github/workflows/pages.yml`. The workflow builds the app
with `base` set to `/sub-guard/` and deploys `dist` to GitHub Pages. Turn on
Pages with "GitHub Actions" as the source in the repository settings.

## Stack

Vite + React + TypeScript + Tailwind CSS v4. Font: Space Grotesk (Google Fonts,
with a system sans fallback).

## Notes

- Clearing the browser's site data erases your entries. Use "Reload sample
  data" or "Erase all" at the bottom of the app to reset.
- Monthly cost is normalised: weekly × 52 ÷ 12, monthly as is, yearly ÷ 12.
- Prices are in Indian rupees (₹) and use the `en-IN` number format.
- The ring uses a fixed ₹2,000 monthly guide. It is a label, not a limit.
