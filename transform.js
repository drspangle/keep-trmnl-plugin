function run(input) {
  const values = getCustomFieldValues(input);
  const rawNotes = Array.isArray(input.notes)
    ? input.notes
    : Array.isArray(input.data && input.data.notes)
      ? input.data.notes
      : [];

  const hideChecked = parseBoolean(values.hide_checked, true);
  const includeTextNotes = parseBoolean(values.include_text_notes, true);
  const selectedNotes = parseSelection(values.selected_notes);
  const normalized = normalizeNotes(rawNotes, { hideChecked, includeTextNotes });
  const selected = selectNotes(normalized, selectedNotes);
  const renderedNotes = selectedNotes.length > 0 ? selected : normalized;
  const totals = countRenderWeight(renderedNotes);

  return {
    notes: renderedNotes,
    available_notes: normalized.map((note) => ({
      id: note.id,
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

function normalizeNotes(notes, options) {
  return notes
    .filter((note) => !note.trashed)
    .map((note) => normalizeNote(note, options))
    .filter((note) => options.includeTextNotes || note.kind === "list")
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

function normalizeNote(note, options) {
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
  return String(value || "").replace(/\s+/g, " ").trim();
}

function selectNotes(notes, selection) {
  if (selection.length === 0) return [];

  const byId = new Map(notes.map((note) => [note.id.toLowerCase(), note]));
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

if (typeof module !== "undefined") {
  module.exports = { run };
}

