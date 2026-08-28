// Vercel Serverless Function: GET /api/weekly
// Reads the "Weekly Energy Check-in" Notion database live and returns it in the
// same shape as data/weekly.json, so the app always reflects whatever is in
// Notion right now — no manual sync step needed once this is deployed.
//
// Setup (one-time, in the Vercel project dashboard -> Settings -> Environment Variables):
//   NOTION_TOKEN        = an Internal Integration Secret from https://www.notion.so/my-integrations
//                          (create an integration, then in Notion open the "Weekly Energy
//                          Check-in" database -> "..." menu -> Connections -> add that integration)
//   NOTION_DATABASE_ID  = 6a3f88d1e1bb4571a9275de230c3b8bf
//
// If NOTION_TOKEN is not set, this endpoint returns 501 and the app falls back
// to the static data/weekly.json snapshot automatically.

const NOTION_VERSION = '2022-06-28';

function batteryFromStatus(status) {
  const m = /^(\d+)%/.exec(status || '');
  return m ? parseInt(m[1], 10) : 0;
}

function clampImpact(intensity) {
  if (typeof intensity !== 'number') return 3;
  const v = Math.round(intensity / 2);
  return Math.max(1, Math.min(5, v));
}

function textOf(prop) {
  if (!prop) return null;
  const arr = prop.rich_text || prop.title || [];
  const s = arr.map((t) => t.plain_text).join('').trim();
  return s || null;
}

function numberOf(prop) {
  return prop && typeof prop.number === 'number' ? prop.number : null;
}

function selectOf(prop) {
  return prop && prop.select ? prop.select.name : null;
}

function dateOf(prop) {
  return prop && prop.date ? prop.date.start : null;
}

async function fetchAllRows(databaseId, token) {
  const rows = [];
  let cursor = undefined;
  do {
    const resp = await fetch(`https://api.notion.com/v1/databases/${databaseId}/query`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Notion-Version': NOTION_VERSION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(cursor ? { start_cursor: cursor, page_size: 100 } : { page_size: 100 }),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`Notion query failed: ${resp.status} ${errText}`);
    }
    const data = await resp.json();
    rows.push(...data.results);
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);
  return rows;
}

function rowToMember(page) {
  const p = page.properties;
  const name = textOf(p['Name']);
  const weekStart = dateOf(p['Week Start']);
  const status = selectOf(p['Status']) || '';
  const battery = batteryFromStatus(status);

  const drains = textOf(p['Energy Drains']);
  const heavy = textOf(p['Heavy Projects']);
  const bringers = textOf(p['Energy Bringers']);
  const inspiring = textOf(p['Inspiring']);

  const tasks = [];
  if (drains) tasks.push({ name: 'Energy Drains', type: 'drain', impact: clampImpact(numberOf(p['Drains Intensity'])), detail: drains });
  if (heavy) tasks.push({ name: 'Heavy Projects', type: 'drain', impact: clampImpact(numberOf(p['Heavy Intensity'])), detail: heavy });
  if (bringers) tasks.push({ name: 'Energy Bringers', type: 'energize', impact: clampImpact(numberOf(p['Bringers Intensity'])), detail: bringers });
  if (inspiring) tasks.push({ name: 'Inspiring Work', type: 'energize', impact: clampImpact(numberOf(p['Inspiring Intensity'])), detail: inspiring });

  return {
    weekStart,
    member: {
      name,
      battery,
      status,
      blocker: heavy || drains || null,
      focus: textOf(p['Neutral / Mixed']),
      action: textOf(p['Suggested Action']),
      tasks,
    },
  };
}

module.exports = async (req, res) => {
  const token = process.env.NOTION_TOKEN;
  const databaseId = process.env.NOTION_DATABASE_ID || '6a3f88d1e1bb4571a9275de230c3b8bf';

  if (!token) {
    res.status(501).json({ error: 'NOTION_TOKEN not configured', weeks: [] });
    return;
  }

  try {
    const pages = await fetchAllRows(databaseId, token);
    const weeksMap = {};
    for (const page of pages) {
      const { weekStart, member } = rowToMember(page);
      if (!weekStart || !member.name) continue;
      if (!weeksMap[weekStart]) weeksMap[weekStart] = [];
      weeksMap[weekStart].push(member);
    }
    const weeks = Object.keys(weeksMap)
      .sort()
      .map((weekStart) => ({ weekStart, members: weeksMap[weekStart] }));

    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    res.status(200).json({
      generatedAt: new Date().toISOString(),
      notionDatabase: `https://app.notion.com/p/${databaseId}`,
      weeks,
    });
  } catch (err) {
    res.status(500).json({ error: String(err && err.message || err), weeks: [] });
  }
};
