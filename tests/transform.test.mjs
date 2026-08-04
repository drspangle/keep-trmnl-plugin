import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync("transform.js", "utf8");
const context = {
  module: { exports: {} },
  console,
  Date,
  Math,
  URLSearchParams
};

vm.createContext(context);
vm.runInContext(source, context, { filename: "transform.js" });

const run = context.module.exports.run || context.run;
assert.equal(typeof run, "function");

const mockKeepChanges = {
  nodes: [
    {
      id: "list-1",
      serverId: "server-list-1",
      kind: "notes#node",
      type: "LIST",
      parentId: "root",
      sortValue: 20,
      title: "Groceries",
      timestamps: {
        created: "2026-08-01T12:00:00.000000Z",
        updated: "2026-08-04T12:00:00.000000Z"
      },
      nodeSettings: {}
    },
    {
      id: "item-1",
      kind: "notes#node",
      type: "LIST_ITEM",
      parentId: "list-1",
      sortValue: 30,
      text: "Milk",
      checked: false,
      timestamps: {
        updated: "2026-08-04T12:00:00.000000Z"
      }
    },
    {
      id: "item-1-child",
      kind: "notes#node",
      type: "LIST_ITEM",
      parentId: "list-1",
      superListItemId: "item-1",
      sortValue: 10,
      text: "Whole milk",
      checked: true,
      timestamps: {
        updated: "2026-08-04T12:00:00.000000Z"
      }
    },
    {
      id: "item-2",
      kind: "notes#node",
      type: "LIST_ITEM",
      parentId: "list-1",
      sortValue: 20,
      text: "Bread",
      checked: true,
      timestamps: {
        updated: "2026-08-04T12:00:00.000000Z"
      }
    },
    {
      id: "item-3",
      kind: "notes#node",
      type: "LIST_ITEM",
      parentId: "list-1",
      sortValue: 10,
      text: "Eggs",
      checked: false,
      timestamps: {
        updated: "2026-08-04T12:00:00.000000Z"
      }
    },
    {
      id: "note-1",
      serverId: "server-note-1",
      kind: "notes#node",
      type: "NOTE",
      parentId: "root",
      sortValue: 10,
      title: "Packing",
      timestamps: {
        created: "2026-08-01T12:00:00.000000Z",
        updated: "2026-08-03T12:00:00.000000Z"
      },
      nodeSettings: {}
    },
    {
      id: "note-1-text",
      kind: "notes#node",
      type: "LIST_ITEM",
      parentId: "note-1",
      sortValue: 10,
      text: "Passport\nChargers\nBoarding pass",
      checked: false,
      timestamps: {
        updated: "2026-08-03T12:00:00.000000Z"
      }
    }
  ]
};

const result = await run({
  mock_keep_changes: mockKeepChanges,
  trmnl: {
    plugin_settings: {
      custom_fields_values: {
        selected_notes: "Groceries",
        hide_checked: true,
        include_text_notes: true
      }
    }
  }
});

assert.equal(result.notes.length, 1);
assert.equal(result.notes[0].id, "list-1");
assert.equal(result.notes[0].items.length, 2);
assert.deepEqual(Array.from(result.notes[0].items, (item) => item.text), ["Milk", "Eggs"]);
assert.equal(result.notes[0].counts.total, 4);
assert.equal(result.notes[0].counts.checked, 2);
assert.equal(result.notes[0].counts.hidden, 2);
assert.equal(result.available_notes.length, 2);

const allNotes = await run({
  mock_keep_changes: mockKeepChanges,
  trmnl: {
    plugin_settings: {
      custom_fields_values: {
        hide_checked: false,
        include_text_notes: true
      }
    }
  }
});

assert.equal(allNotes.notes.length, 2);
assert.equal(allNotes.notes[1].items.length, 3);
assert.equal(allNotes.notes[0].items[1].level, 1);

const missingConfig = await run({
  trmnl: {
    plugin_settings: {
      custom_fields_values: {}
    }
  }
});

assert.equal(missingConfig.notes.length, 0);
assert.equal(missingConfig.error, "Google Keep sync failed");
assert.match(missingConfig.message, /Missing Google email/);

console.log("transform tests passed");
