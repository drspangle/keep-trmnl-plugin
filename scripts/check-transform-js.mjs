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
  notes: [
    {
      name: "notes/groceries",
      title: "Groceries",
      updateTime: "2026-08-04T12:00:00Z",
      body: {
        list: {
          listItems: [
            { text: { text: "Milk" }, checked: false },
            { text: { text: "Bread" }, checked: true }
          ]
        }
      }
    },
    {
      name: "notes/packing",
      title: "Packing",
      updateTime: "2026-08-03T12:00:00Z",
      body: {
        text: {
          text: "Passport\nCharger"
        }
      }
    }
  ],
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
assert.equal(result.notes[0].id, "notes/groceries");
assert.equal(result.notes[0].items.length, 1);
assert.equal(result.available_notes.length, 2);

console.log("transform check passed");

