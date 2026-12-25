# Escape Hatch Search

Next.js app that searches podcast transcripts and answers with citations. Live at search.escapehatchpod.com. `README.md` covers the architecture, environment variables and scripts; `docs/query-journey.md` follows a query end to end.

## Run

```bash
npm install
npm run dev      # http://localhost:3000, needs .env.local (keys listed in README.md)
```

## Build

- Local check: `npm run build:local` (plain `next build`).
- **Don't run `npm run build` locally.** It is the deploy build: it can re-embed transcripts, upload search data to the production Blob store, and delete the local `vector-store.json`, `bm25-index.json`, `topic-vectors.json` and `topic-cache.json`.

## Verify

Run these for every change. They need no API keys:

```bash
npm test                      # every file in the test:* scripts, in one parallel run
npx tsc --noEmit
npm run lint                  # must have no errors; the existing warnings are known
npm run regression:queries    # the only check CI runs
npm run regression:routing
```

Then, depending on what changed:

- **Retrieval or ranking:** `npm run regression:retrieval`. Uses `.env.local` and calls paid APIs.
- **Answers, prompts or agent search:** with the dev server running, `npm run eval -- --tag <tag>` or `-- --name "<case>"`. Ask before running the full eval; it is slow and costs money.
- **UI:** open the page in the dev server and check it.

New tests: add the file to one of the `test:*` scripts, or `npm test` won't run it. These existing tests aren't in any script, so run them directly when you touch their modules: `query-classifier`, `routing-policy`, `sheet-snapshot`, `sse-heartbeat`, `transcript-list`, `trivia` (all `src/lib/*.test.ts`):

```bash
node --import tsx --test src/lib/routing-policy.test.ts
```

## Things that bite

- `src/lib/metadata-data.ts` is written by `sync-metadata` from the Google Sheet. Fix metadata in the sheet, not the file. Don't run `npm run bundle`, which overwrites it with older data.
- Scheduled GitHub Actions commit to `master` daily. Pull before you start and before you push.
- Scripts that ingest, upload, sync, restore or notify act on production data or Discord. Don't run them to test a change unless asked.
- `.env.local`, `.env.local.save` and `secrets/` hold credentials. Never print or commit them. `.env.local.save` isn't gitignored, so stage files by name, not with `git add -A`.
- The default branch is `master`.
