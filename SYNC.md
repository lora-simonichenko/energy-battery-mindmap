# Weekly data sync

The HUD reads team data from `data/weekly.json` (not hardcoded in `index.html` anymore).

Source of truth: [Weekly Energy Check-in](https://app.notion.com/p/6a3f88d1e1bb4571a9275de230c3b8bf) — a Notion database. Each row is one teammate's check-in for one week (Name, Week Start, Status, and the 5 energy-map questions with 1–10 intensity ratings).

`data/weekly.json` shape:

```json
{
  "generatedAt": "ISO timestamp",
  "notionDatabase": "https://app.notion.com/p/6a3f88d1e1bb4571a9275de230c3b8bf",
  "weeks": [
    {
      "weekStart": "YYYY-MM-DD",
      "members": [
        {
          "name": "Theo",
          "battery": 75,
          "status": "75% - Running Well",
          "blocker": "text or null",
          "focus": "text or null",
          "action": "text or null",
          "tasks": [
            { "name": "Energy Drains", "type": "drain", "impact": 1-5, "detail": "free text from Notion" },
            { "name": "Heavy Projects", "type": "drain", "impact": 1-5, "detail": "..." },
            { "name": "Energy Bringers", "type": "energize", "impact": 1-5, "detail": "..." },
            { "name": "Inspiring Work", "type": "energize", "impact": 1-5, "detail": "..." }
          ]
        }
      ]
    }
  ]
}
```

`impact` = the Notion intensity (1–10) divided by 2 and rounded, clamped to 1–5. A task entry is only included when its text field is non-empty. `status` text like "75% - Running Well" maps to `battery` by taking the leading number.

Re-generating `data/weekly.json` by hand: query the `Weekly Energy Check-in` Notion database, group rows by Week Start, build the JSON above, then commit and push.

## Live sync (no manual regeneration needed)

`api/weekly.js` is a Vercel serverless function that queries the Notion database directly on every page load, so edits in Notion show up in the app automatically — `data/weekly.json` becomes just a fallback for when the API isn't reachable (e.g. opening the file locally without deploying).

One-time setup, once this repo is deployed on Vercel:

1. Go to https://www.notion.so/my-integrations and create a new **Internal Integration**. Copy its "Internal Integration Secret".
2. Open the [Weekly Energy Check-in](https://app.notion.com/p/6a3f88d1e1bb4571a9275de230c3b8bf) database in Notion → "..." menu (top right) → **Connections** → add the integration you just created.
3. In the Vercel project → Settings → Environment Variables, add:
   - `NOTION_TOKEN` = the secret from step 1
   - `NOTION_DATABASE_ID` = `6a3f88d1e1bb4571a9275de230c3b8bf`
4. Redeploy (Vercel does this automatically after an env var change, or trigger it manually from the Deployments tab).

After that, `/api/weekly` always reflects whatever is currently in the Notion table — add or edit a row, refresh the app, see it.

