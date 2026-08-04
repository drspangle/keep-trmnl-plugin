const ANDROID_AUTH_URL = "https://android.clients.google.com/auth";
const KEEP_CHANGES_URL = "https://www.googleapis.com/notes/v1/changes";
const KEEP_SCOPES = "oauth2:https://www.googleapis.com/auth/memento https://www.googleapis.com/auth/reminders";
const KEEP_ANDROID_APP = "com.google.android.keep";
const KEEP_ANDROID_CLIENT_SIG = "38918a453d07199354f8b19af05ec6562ced5788";

async function run(input) {
  try {
    const values = getCustomFieldValues(input);
    const hideChecked = parseBoolean(values.hide_checked, true);
    const includeTextNotes = parseBoolean(values.include_text_notes, true);
    const selectedNotes = parseSelection(values.selected_notes);
    const rawChanges = input && input.mock_keep_changes
      ? input.mock_keep_changes
      : await fetchPrivateKeepChanges({
        email: values.google_email,
        androidId: values.android_id,
        masterToken: values.keep_master_token
      });

    const normalized = normalizePrivateKeepChanges(rawChanges, { hideChecked, includeTextNotes });
    const selected = selectNotes(normalized, selectedNotes);
    const renderedNotes = selectedNotes.length > 0 ? selected : normalized;
    const totals = countRenderWeight(renderedNotes);

    return {
      notes: renderedNotes,
      available_notes: normalized.map((note) => ({
        id: note.id,
        server_id: note.server_id,
        title: note.title,
        kind: note.kind,
        open: note.counts.open,
        total: note.counts.total,
        updated_at: note.updatedAt
      })),
      density: chooseDensity(totals),
      generated_at: new Date().toISOString(),
      message: renderedNotes.length === 0
        ? "No Google Keep notes matched this configuration."
        : "",
      totals
    };
  } catch (error) {
    return renderError(safeErrorMessage(error));
  }
}

async function fetchPrivateKeepChanges(config) {
  validatePrivateKeepConfig(config);
  const authToken = await fetchKeepAuthToken(config);
  const response = await fetch(KEEP_CHANGES_URL, {
    method: "POST",
    headers: {
      "authorization": `OAuth ${authToken}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      nodes: [],
      clientTimestamp: keepTimestamp(new Date()),
      requestHeader: {
        clientSessionId: `s--${Date.now()}--${Math.floor(Math.random() * 9000000000) + 1000000000}`,
        clientPlatform: "ANDROID",
        clientVersion: {
          major: "9",
          minor: "9",
          build: "9",
          revision: "9"
        },
        capabilities: [
          { type: "NC" },
          { type: "PI" },
          { type: "LB" },
          { type: "AN" },
          { type: "SH" },
          { type: "DR" },
          { type: "TR" },
          { type: "IN" },
          { type: "SNB" },
          { type: "MI" },
          { type: "CO" }
        ]
      }
    })
  });

  if (!response.ok) {
    throw new Error(`Keep sync failed with HTTP ${response.status}`);
  }

  return response.json();
}

async function fetchKeepAuthToken(config) {
  const body = new URLSearchParams({
    accountType: "HOSTED_OR_GOOGLE",
    Email: config.email,
    has_permission: "1",
    EncryptedPasswd: config.masterToken,
    source: "android",
    androidId: config.androidId,
    device_country: "us",
    operatorCountry: "us",
    lang: "en",
    sdk_version: "17",
    service: KEEP_SCOPES,
    app: KEEP_ANDROID_APP,
    client_sig: KEEP_ANDROID_CLIENT_SIG
  });

  const response = await fetch(ANDROID_AUTH_URL, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded"
    },
    body: body.toString()
  });

  const text = await response.text();
  const parsed = parseGoogleAuthResponse(text);

  if (!response.ok || !parsed.Auth) {
    const reason = parsed.Error || parsed.error || `HTTP ${response.status}`;
    throw new Error(`Google Keep token exchange failed: ${reason}`);
  }

  return parsed.Auth;
}

function validatePrivateKeepConfig(config) {
  if (!cleanText(config.email)) {
    throw new Error("Missing Google email.");
  }

  if (!cleanText(config.androidId) || !/^[0-9a-f]{16}$/i.test(cleanText(config.androidId))) {
    throw new Error("Missing or invalid Android ID. Use the same 16-character hex ID used to generate the token.");
  }

  if (!cleanText(config.masterToken)) {
    throw new Error("Missing Keep master token.");
  }
}

function parseGoogleAuthResponse(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .reduce((acc, line) => {
      const index = line.indexOf("=");
      if (index > -1) {
        acc[line.slice(0, index)] = line.slice(index + 1);
      }
      return acc;
    }, {});
}

function normalizePrivateKeepChanges(changes, options) {
  const nodes = Array.isArray(changes && changes.nodes) ? changes.nodes : [];
  const byParent = new Map();

  for (const node of nodes) {
    const parentId = node.parentId || "";
    if (!byParent.has(parentId)) byParent.set(parentId, []);
    byParent.get(parentId).push(node);
  }

  for (const children of byParent.values()) {
    children.sort(comparePrivateNodeSort);
  }

  return nodes
    .filter((node) => isTopLevelKeepNode(node))
    .filter((node) => !isPrivateNodeRemoved(node))
    .map((node) => normalizePrivateTopLevelNode(node, byParent, options))
    .filter((note) => options.includeTextNotes || note.kind === "list")
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

function normalizePrivateTopLevelNode(node, byParent, options) {
  const title = cleanText(node.title) || "Untitled";
  const id = node.id || node.serverId || title;
  const updatedAt = getPrivateNodeUpdatedAt(node);

  if (node.type === "LIST") {
    const stats = { total: 0, checked: 0, hidden: 0 };
    const items = flattenPrivateListItems(byParent.get(id) || [], byParent, {
      hideChecked: Boolean(options.hideChecked),
      stats,
      level: 0
    });

    return {
      id,
      server_id: node.serverId || "",
      title,
      kind: "list",
      items,
      counts: {
        total: stats.total,
        checked: stats.checked,
        hidden: stats.hidden,
        open: Math.max(0, stats.total - stats.checked)
      },
      updatedAt
    };
  }

  const items = textToItems(getPrivateNoteText(node, byParent));
  return {
    id,
    server_id: node.serverId || "",
    title,
    kind: "text",
    items,
    counts: {
      total: items.length,
      checked: 0,
      hidden: 0,
      open: items.length
    },
    updatedAt
  };
}

function flattenPrivateListItems(items, byParent, context) {
  const topLevelItems = [];
  const bySuperListItem = new Map();

  for (const item of items.filter((node) => node.type === "LIST_ITEM" && !isPrivateNodeRemoved(node))) {
    const superListItemId = cleanText(item.superListItemId);
    if (superListItemId) {
      if (!bySuperListItem.has(superListItemId)) bySuperListItem.set(superListItemId, []);
      bySuperListItem.get(superListItemId).push(item);
    } else {
      topLevelItems.push(item);
    }
  }

  for (const children of bySuperListItem.values()) {
    children.sort(comparePrivateNodeSort);
  }

  return flattenPrivateListTree(topLevelItems, byParent, bySuperListItem, context, new Set());
}

function flattenPrivateListTree(items, byParent, bySuperListItem, context, seen) {
  const output = [];

  for (const item of items.filter((node) => node.type === "LIST_ITEM" && !isPrivateNodeRemoved(node))) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);

    const text = cleanText(item.text);
    const checked = isPrivateListItemChecked(item);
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

    const childItems = uniquePrivateListItems(
      bySuperListItem.get(item.id) || [],
      byParent.get(item.id) || []
    );

    output.push(...flattenPrivateListTree(childItems, byParent, bySuperListItem, {
      ...context,
      level: Math.min(1, context.level + 1)
    }, seen));
  }

  return output;
}

function uniquePrivateListItems(...groups) {
  const seen = new Set();
  const output = [];

  for (const item of groups.flat()) {
    if (!item || item.type !== "LIST_ITEM" || isPrivateNodeRemoved(item) || seen.has(item.id)) continue;
    seen.add(item.id);
    output.push(item);
  }

  return output.sort(comparePrivateNodeSort);
}

function isTopLevelKeepNode(node) {
  return (node.type === "NOTE" || node.type === "LIST") && node.parentId === "root";
}

function isPrivateNodeRemoved(node) {
  const timestamps = node.timestamps || {};
  return Boolean(
    node.deleted ||
    node.trashed ||
    positiveTimestamp(timestamps.deleted) ||
    positiveTimestamp(timestamps.trashed)
  );
}

function positiveTimestamp(value) {
  if (!value || value === "1970-01-01T00:00:00.000000Z") return false;
  const time = Date.parse(String(value).replace(/(\.\d{3})\d+Z$/, "$1Z"));
  return Number.isFinite(time) && time > 0;
}

function isPrivateListItemChecked(item) {
  return Boolean(item.checked || item.isChecked || positiveTimestamp(item.checkedTime));
}

function getPrivateNodeUpdatedAt(node) {
  const timestamps = node.timestamps || {};
  return timestamps.userEdited || timestamps.updated || timestamps.created || "";
}

function getPrivateNoteText(node, byParent) {
  if (node.text) return node.text;

  return (byParent.get(node.id) || [])
    .filter((child) => child.type === "LIST_ITEM" && !isPrivateNodeRemoved(child))
    .sort(comparePrivateNodeSort)
    .map((child) => child.text)
    .filter(Boolean)
    .join("\n");
}

function comparePrivateNodeSort(a, b) {
  const sortA = Number(a.sortValue || 0);
  const sortB = Number(b.sortValue || 0);
  return sortB - sortA;
}

function getCustomFieldValues(input) {
  return (
    input &&
    input.trmnl &&
    input.trmnl.plugin_settings &&
    input.trmnl.plugin_settings.custom_fields_values
  ) || {};
}

function parseBoolean(value, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  return ["1", "true", "yes", "on"].includes(String(value).trim().toLowerCase());
}

function parseSelection(value) {
  if (value === undefined || value === null || value === "") return [];
  if (Array.isArray(value)) return value.map(String).map((item) => item.trim()).filter(Boolean);
  if (typeof value === "object") return Object.values(value).flatMap(parseSelection);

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
  return String(value || "").replace(/\s+/g, " ").trim();
}

function selectNotes(notes, selection) {
  if (selection.length === 0) return [];

  const byId = new Map(notes.flatMap((note) => [
    [note.id.toLowerCase(), note],
    [String(note.server_id || "").toLowerCase(), note]
  ]));
  const byTitle = new Map(notes.map((note) => [note.title.toLowerCase(), note]));
  const selected = [];
  const seen = new Set();

  for (const raw of selection) {
    const key = raw.toLowerCase();
    const note = byId.get(key) || byTitle.get(key);
    if (note && !seen.has(note.id)) {
      selected.push(note);
      seen.add(note.id);
    }
  }

  return selected;
}

function countRenderWeight(notes) {
  return notes.reduce((acc, note) => {
    acc.notes += 1;
    acc.items += note.items.length;
    acc.characters += note.title.length;
    for (const item of note.items) acc.characters += item.text.length;
    return acc;
  }, { notes: 0, items: 0, characters: 0 });
}

function chooseDensity(totals) {
  const weight = totals.items * 22 + totals.characters + totals.notes * 80;
  if (weight > 2400 || totals.items > 55) return "micro";
  if (weight > 1500 || totals.items > 34) return "dense";
  if (weight > 850 || totals.items > 18) return "compact";
  return "regular";
}

function keepTimestamp(date) {
  return date.toISOString().replace("Z", "000Z");
}

function safeErrorMessage(error) {
  return error && error.message ? error.message : "Google Keep sync failed.";
}

function renderError(message) {
  return {
    notes: [],
    available_notes: [],
    density: "regular",
    error: "Google Keep sync failed",
    message,
    totals: { notes: 0, items: 0, characters: 0 }
  };
}

if (typeof module !== "undefined") {
  module.exports = { run };
}
