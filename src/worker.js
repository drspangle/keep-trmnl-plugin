import {
  buildOptions,
  buildRenderData,
  extractAccessToken,
  listKeepNotes,
  parseBoolean,
  parseSelection,
  readRequestPayload
} from "./keep.js";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "authorization, content-type"
};

export default {
  async fetch(request, env) {
    return handleRequest(request, env);
  }
};

export async function handleRequest(request, env = {}) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: JSON_HEADERS });
  }

  const url = new URL(request.url);

  if (url.pathname === "/health") {
    return json({ ok: true });
  }

  if (url.pathname === "/trmnl/options") {
    return handleOptions(request, env);
  }

  if (url.pathname === "/trmnl/notes" || url.pathname === "/trmnl/render") {
    return handleNotes(request, env);
  }

  return json({ error: "Not found" }, 404);
}

async function handleOptions(request, env) {
  const payload = await readRequestPayload(request);
  const accessToken = extractAccessToken(request, payload) || env.DEV_GOOGLE_ACCESS_TOKEN || "";

  if (!accessToken) {
    return json({ error: "Missing Google OAuth access token" }, 401);
  }

  try {
    const includeTextNotes = parseBoolean(
      payload.include_text_notes ||
      payload.settings_custom_fields_values_include_text_notes,
      true
    );
    const notes = await listKeepNotes(accessToken, env.fetch || fetch);
    return json(buildOptions(notes, { includeTextNotes }));
  } catch (error) {
    return json({ error: error.message }, 502);
  }
}

async function handleNotes(request, env) {
  const url = new URL(request.url);
  const payload = await readRequestPayload(request);
  const accessToken = extractAccessToken(request, payload) || env.DEV_GOOGLE_ACCESS_TOKEN || "";

  if (!accessToken) {
    return json({
      notes: [],
      density: "regular",
      error: "Missing Google OAuth access token",
      message: "Check OAuth and polling headers."
    }, 401);
  }

  try {
    const selectedNotes = parseSelection(
      url.searchParams.get("selected_notes") ||
      url.searchParams.get("selected") ||
      payload.selected_notes ||
      payload.settings_custom_fields_values_selected_notes
    );
    const hideChecked = parseBoolean(
      url.searchParams.get("hide_checked") ||
      payload.hide_checked ||
      payload.settings_custom_fields_values_hide_checked,
      true
    );
    const includeTextNotes = parseBoolean(
      url.searchParams.get("include_text_notes") ||
      payload.include_text_notes ||
      payload.settings_custom_fields_values_include_text_notes,
      true
    );

    const notes = await listKeepNotes(accessToken, env.fetch || fetch);
    return json(buildRenderData(notes, {
      selectedNotes,
      hideChecked,
      includeTextNotes
    }));
  } catch (error) {
    return json({
      notes: [],
      density: "regular",
      error: "Google Keep sync failed",
      message: error.message
    }, 502);
  }
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: JSON_HEADERS
  });
}

