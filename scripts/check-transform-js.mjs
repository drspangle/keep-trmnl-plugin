import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync("transform.js", "utf8");
const context = {
  module: { exports: {} },
  console,
  Date
};

vm.createContext(context);
vm.runInContext(source, context, { filename: "transform.js" });

const run = context.module.exports.run || context.run;
assert.equal(typeof run, "function");

const result = run({
  mock_keep_changes: {
    nodes: [
    {
      id: "notes-groceries",
      title: "Groceries",
      type: "LIST",
      parentId: "root",
      sortValue: 20,
      timestamps: {
        updated: "2026-08-04T12:00:00.000000Z"
      }
    },
    {
      id: "item-milk",
      type: "LIST_ITEM",
      parentId: "notes-groceries",
      sortValue: 10,
      text: "Milk",
      checked: false,
      timestamps: {}
    },
    {
      id: "item-bread",
      type: "LIST_ITEM",
      parentId: "notes-groceries",
      sortValue: 5,
      text: "Bread",
      checked: true,
      timestamps: {}
    }
  ]},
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

const awaited = await Promise.resolve(result);

assert.equal(awaited.notes.length, 1);
assert.equal(awaited.notes[0].id, "notes-groceries");
assert.equal(awaited.notes[0].items.length, 1);
assert.equal(awaited.available_notes.length, 1);

console.log("transform check passed");
