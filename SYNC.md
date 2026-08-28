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
          "name": "Maryna",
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

Re-generating this file: query the `Weekly Energy Check-in` Notion database, group rows by Week Start, build the JSON above, then commit and push. This repo has a scheduled task set up to do that automatically — see the task named "Sync Energy Battery data from Notion" in Claude's scheduled tasks.
