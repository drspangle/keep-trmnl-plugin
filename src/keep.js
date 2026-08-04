const KEEP_API_ROOT = "https://keep.googleapis.com/v1";
const DEFAULT_PAGE_SIZE = 100;

export function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  return ["1", "true", "yes", "on"].includes(String(value).trim().toLowerCase());
}

export function parseSelection(value) {
  if (value === undefined || value === null || value === "") return [];
  if (Array.isArray(value)) return value.map(String).map((item) => item.trim()).filter(Boolean);

  if (typeof value === "object") {
    return Object.values(value).flatMap(parseSelection);
  }

  const raw = String(value).trim();
  if (!raw) return [];

  if (raw.startsWith("[") || raw.startsWith("{")) {
    try {
      return parseSelection(JSON.parse(raw));
    } catch {
      return [raw];
    }
  }

  return raw.split(",").map((item) => item.trim()).filter(Boolean);
}

export function extractAccessToken(request, payload = {}) {
  const auth = request.headers.get("authorization") || request.headers.get("Authorization") || "";
  const bearer = auth.match(/^Bearer\s+(.+)$/i);
  if (bearer) return bearer[1].trim();

  const candidates = [
    payload.oauth_access_token,
    payload.access_token,
    payload.settings_oauth_access_token,
    payload.plugin_setting && payload.plugin_setting.oauth_access_token,
    payload.plugin_setting && payload.plugin_setting.access_token,
    payload.plugin_setting && payload.plugin_setting.settings_oauth_access_token
  ];

  return candidates.find((candidate) => typeof candidate === "string" && candidate.trim()) || "";
}

export async function readRequestPayload(request) {
  const contentType = request.headers.get("content-type") || "";
  if (request.method === "GET" || request.method === "HEAD") return {};

  if (contentType.includes("application/json")) {
    try {
      return await request.json();
    } catch {
      return {};
    }
  }

  if (contentType.includes("application/x-www-form-urlencoded") || contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    return Object.fromEntries(form.entries());
  }

  return {};
}

export async function listKeepNotes(accessToken, fetchImpl = fetch) {
  const notes = [];
  let pageToken = "";

  do {
    const url = new URL(`${KEEP_API_ROOT}/notes`);
    url.searchParams.set("pageSize", String(DEFAULT_PAGE_SIZE));
    url.searchParams.set("filter", "trashed=false");
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const response = await fetchImpl(url, {
      headers: {
        authorization: `Bearer ${accessToken}`,
        accept: "application/json"
      }
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Google Keep API returned ${response.status}: ${text.slice(0, 200)}`);
    }

    const body = await response.json();
    notes.push(...(body.notes || []));
    pageToken = body.nextPageToken || "";
  } while (pageToken);

  return notes;
}

export function normalizeNotes(notes, options = {}) {
  return notes
    .filter((note) => !note.trashed)
    .map((note) => normalizeNote(note, options))
    .filter((note) => options.includeTextNotes || note.kind === "list");
}

export function normalizeNote(note, options = {}) {
  const title = cleanText(note.title) || "Untitled";
  const listItems = note.body && note.body.list && Array.isArray(note.body.list.listItems)
    ? note.body.list.listItems
    : null;

  if (listItems) {
    const stats = { total: 0, checked: 0, hidden: 0 };
    const items = flattenListItems(listItems, {
      hideChecked: Boolean(options.hideChecked),
      stats,
      level: 0
    });

    return {
      id: note.name,
      title,
      kind: "list",
      items,
      counts: {
        total: stats.total,
        checked: stats.checked,
        hidden: stats.hidden,
        open: Math.max(0, stats.total - stats.checked)
      },
      updatedAt: note.updateTime || ""
    };
  }

  const text = note.body && note.body.text ? note.body.text.text : "";
  const items = textToItems(text);

  return {
    id: note.name,
    title,
    kind: "text",
    items,
    counts: {
      total: items.length,
      checked: 0,
      hidden: 0,
      open: items.length
    },
    updatedAt: note.updateTime || ""
  };
}

function flattenListItems(items, context) {
  const output = [];

  for (const item of items) {
    const text = cleanText(item.text && item.text.text);
    const checked = Boolean(item.checked);
    context.stats.total += 1;
    if (checked) context.stats.checked += 1;

    if (checked && context.hideChecked) {
      context.stats.hidden += 1;
    } else if (text) {
      output.push({
        text,
        checked,
        level: context.level,
        kind: "check"
      });
    }

    if (Array.isArray(item.childListItems) && item.childListItems.length > 0) {
      output.push(...flattenListItems(item.childListItems, {
        ...context,
        level: Math.min(1, context.level + 1)
      }));
    }
  }

  return output;
}

function textToItems(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => cleanText(line))
    .filter(Boolean)
    .map((line) => ({
      text: line,
      checked: false,
      level: 0,
      kind: "text"
    }));
}

function cleanText(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim();
}

export function selectNotes(notes, selection) {
  const selectedIds = parseSelection(selection);
  if (selectedIds.length === 0) return [];

  const byId = new Map(notes.map((note) => [note.id, note]));
  return selectedIds.map((id) => byId.get(id)).filter(Boolean);
}

export function buildOptions(notes, options = {}) {
  return normalizeNotes(notes, options)
    .sort((a, b) => a.title.localeCompare(b.title))
    .map((note) => ({
      [`${note.title} [${note.kind}]`]: note.id
    }));
}

export function buildRenderData(notes, options = {}) {
  const normalized = normalizeNotes(notes, options);
  const selected = selectNotes(normalized, options.selectedNotes);
  const totals = countRenderWeight(selected);

  return {
    notes: selected,
    density: chooseDensity(totals),
    generated_at: new Date().toISOString(),
    message: selected.length === 0 ? "Select one or more Google Keep notes in plugin settings." : "",
    totals
  };
}

export function countRenderWeight(notes) {
  return notes.reduce((acc, note) => {
    acc.notes += 1;
    acc.items += note.items.length;
    acc.characters += note.title.length;
    for (const item of note.items) acc.characters += item.text.length;
    return acc;
  }, { notes: 0, items: 0, characters: 0 });
}

export function chooseDensity(totals) {
  const weight = totals.items * 22 + totals.characters + totals.notes * 80;
  if (weight > 2400 || totals.items > 55) return "micro";
  if (weight > 1500 || totals.items > 34) return "dense";
  if (weight > 850 || totals.items > 18) return "compact";
  return "regular";
}
