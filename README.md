# meetmiddle-sg

Find a fair place for two people to meet in Singapore, judged by MRT and bus time rather than distance on a map, then pick somewhere to eat or hang out nearby.

1. You add where you're starting and get a link.
2. You send the link to your date on WhatsApp or Telegram. They add where they're starting in the browser, no app needed.
3. You both see the 3 fairest areas (MRT stations), with each person's minutes and how even the trips are.
4. Pick an area and get food, cafes and things to do around it, with a "Just pick for us" button and a rain switch that puts indoor places first when the 2-hour forecast shows rain.

You can also enter both start points yourself ("I'll enter both"). It's a mobile web app (Next.js) that can be added to the home screen.

## Run it on your computer

You need [Node.js](https://nodejs.org/) 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Everything works with no accounts or keys:

| Part | Without keys | With keys |
| --- | --- | --- |
| Address and postal code search | MRT station names only | OneMap search: postal codes, addresses, places |
| Travel times between stations | Estimated from the MRT map | OneMap's real public transport times |
| Getting from your start to a station | Estimated walk or feeder bus | OneMap routing, including buses |
| Places | Clearly labelled sample places | Google Places |
| Rain switch | data.gov.sg 2-hour forecast (free, no key) | same |
| Share links | Kept in server memory (fine for `npm run dev`) | Supabase |

http://localhost:3000/api/status shows which parts are live.

To try it on your phone while testing, run `npm run dev -- -H 0.0.0.0` and open your computer's IP address on the same Wi-Fi, for example `http://192.168.1.20:3000`. "Use my location" needs HTTPS, so on a phone it works once deployed; typing a postal code works everywhere.

Other commands:

```bash
npm test            # tests for the engine, providers, share links and "just pick"
npm run typecheck
npm run build
npm run try -- "Jurong East" "Tampines"     # top 3 areas for two start points, offline
npm run try -- 1.3521,103.8198 "Pasir Ris"  # station names or lat,lng
```

## Accounts and keys you need

Copy `.env.example` to `.env.local` and fill in each key as you get it. When you deploy, add the same keys in Vercel under Project > Settings > Environment Variables. Never commit `.env.local` (it's in `.gitignore`).

1. **OneMap (free).** Register at https://www.onemap.gov.sg/apidocs/register with your email and confirm it.
   - Put the email and password in `ONEMAP_EMAIL` and `ONEMAP_PASSWORD`. The app gets a token from them by itself and renews it every 3 days. OneMap's address search needs them too (it answers "401" without them), so set them before trying the search box or the data scripts.
   - Then run `npm run data:coords` (exact station coordinates, about a minute) and `npm run data:onemap` (real station-to-station times, roughly 1.5 to 2 hours; you can stop it and run it again). Commit the two files they change in `data/`.
   - Read OneMap's terms of use before launch. The research didn't find published usage limits or commercial terms.
2. **Google Places API (New) (paid past the free tier).** In https://console.cloud.google.com create a project, add billing, turn on "Places API (New)", then create an API key under APIs & Services > Credentials and restrict it to that API.
   - Put it in `GOOGLE_PLACES_API_KEY`. It stays on the server and never reaches the browser.
   - Cost: the app asks for ratings, price and opening hours, which puts each search in Google's Enterprise tier. Check the current prices at https://developers.google.com/maps/billing-and-pricing/pricing and set a budget alert. Each area and tab is cached for 10 minutes to save calls.
3. **Supabase (free tier).** Create a project at https://supabase.com, open SQL Editor and run `supabase/migrations/0001_meetups.sql`. It ends with a `grant` line that some newer projects need, or saving a meetup fails.
   - From Project Settings > API Keys, put the Project URL in `SUPABASE_URL` and the `service_role` key (on the "Legacy API keys" tab) in `SUPABASE_SERVICE_ROLE_KEY`. The publishable key won't work. That key is a secret; this app only uses it on the server.
   - You need this before deploying: without it, share links break on Vercel, because each request can land on a different server.
4. **Vercel (free tier).** At https://vercel.com, import the `meetmiddle-sg` GitHub repo, add the keys above and deploy. Vercel runs `npm run build` itself.

## How the fairness works

- **Candidates:** every open MRT station. LRT stations count for getting around, but aren't offered as meeting areas because few have places to go.
- **Each person's minutes:** from their start to their 4 nearest stations (walk or feeder bus, or OneMap's real route to the nearest 3 when keys are set), then the train time from there.
- **Score:** the longest trip plus a tenth of the total, `max(tA, tB) + 0.1 × (tA + tB)`. Lowest wins. The 0.1 is a starting guess to tune with real tests.
- **Top 3:** the best three that are at least 1.2 km apart, so the choice feels real.
- **Fairness label:** under 5 minutes apart is "very fair", under 10 "fair", under 15 "a bit uneven", then "uneven".
- **Built-in estimate** (until the OneMap table exists): 3 minutes' first wait, 1 minute per stop plus 1.1 minutes per km, and 5 minutes per line change.

Check it against Google Maps for 10 real pairs of addresses with `npm run try`. If the minutes are off by more than about 5, the numbers to tune are in `src/lib/network/graph.ts` and `src/lib/fairness.ts`.

## Station data

`src/lib/network/stations.ts` lists all 187 MRT and LRT stations and the line order as of December 2026, including Circle Line Stage 6 (opened 12 Jul 2026). Bedok South, Sungei Bedok and Xilin carry an opening date of 26 Dec 2026 and switch on by themselves that day.

The coordinates in that file were typed by hand and can be a few hundred metres off. `npm run data:coords` replaces them with OneMap's. When a new line opens (the Jurong Region Line from 2027), add its stations and segments there, then rerun both data scripts.

## Privacy

- Start points are rounded to about 110 m before they're stored.
- The API never sends one person's start point to the other: results carry only minutes and the meeting areas.
- Meetups are deleted 6 hours after they're made, and either person can delete one sooner.
- Directions links open Google Maps with only the destination, so each phone starts from where it is.

## Project layout

```
src/app/                  pages and API routes (Next.js App Router)
  page.tsx                start screen
  m/[id]/page.tsx         share link: join, wait, results, places
  api/meetups/...         create, read, join and delete a meetup
  api/geocode             address and postal code search (OneMap)
  api/places              places around an area, plus the rain forecast
  api/status              which parts are live
src/components/           LocationInput, Results, AreaMap (MapLibre with OneMap tiles), Places
src/lib/network/          stations, lines, travel-time estimate, OneMap table loader
src/lib/fairness.ts       the scoring engine
src/lib/pick.ts           "Just pick for us"
src/lib/providers/        OneMap, Google Places, data.gov.sg weather
src/lib/store/            meetup storage: memory or Supabase
scripts/                  data:coords, data:onemap, try
supabase/migrations/      the meetups table
tests/                    Vitest tests
```

## Not built yet

From the research plan, for after the soft launch: groups of 3 to 5 people, the last-train warning, hawker centres from data.gov.sg as first-class picks, a hand-picked spot list to cut Google costs, group voting, and app store versions.
