import assert from "node:assert/strict";
import {
  buildOptions,
  buildRenderData,
  chooseDensity,
  normalizeNote,
  parseSelection
} from "../src/keep.js";

const checklistNote = {
  name: "notes/groceries",
  title: "Groceries",
  updateTime: "2026-08-04T12:00:00Z",
  body: {
    list: {
      listItems: [
        {
          text: { text: "Milk" },
          checked: false,
          childListItems: [
            {
              text: { text: "Whole milk" },
              checked: true
            }
          ]
        },
        {
          text: { text: "Bread" },
          checked: true
        },
        {
          text: { text: "Eggs" },
          checked: false
        }
      ]
    }
  }
};

const textNote = {
  name: "notes/packing",
  title: "Packing",
  body: {
    text: {
      text: "Passport\nChargers\nBoarding pass"
    }
  }
};

assert.deepEqual(parseSelection("notes/a, notes/b"), ["notes/a", "notes/b"]);
assert.deepEqual(parseSelection("[\"notes/a\",\"notes/b\"]"), ["notes/a", "notes/b"]);
assert.deepEqual(parseSelection({ a: "notes/a", b: ["notes/b"] }), ["notes/a", "notes/b"]);

const visibleChecklist = normalizeNote(checklistNote, { hideChecked: true });
assert.equal(visibleChecklist.kind, "list");
assert.equal(visibleChecklist.items.length, 2);
assert.equal(visibleChecklist.counts.total, 4);
assert.equal(visibleChecklist.counts.checked, 2);
assert.equal(visibleChecklist.counts.hidden, 2);
assert.deepEqual(visibleChecklist.items.map((item) => item.text), ["Milk", "Eggs"]);

const fullChecklist = normalizeNote(checklistNote, { hideChecked: false });
assert.equal(fullChecklist.items.length, 4);
assert.equal(fullChecklist.items[1].level, 1);
assert.equal(fullChecklist.items[1].checked, true);

const renderData = buildRenderData([checklistNote, textNote], {
  selectedNotes: ["notes/groceries", "notes/packing"],
  hideChecked: true,
  includeTextNotes: true
});
assert.equal(renderData.notes.length, 2);
assert.equal(renderData.notes[1].items.length, 3);
assert.equal(renderData.message, "");

const options = buildOptions([checklistNote, textNote], { includeTextNotes: true });
assert.deepEqual(options, [
  { "Groceries [list]": "notes/groceries" },
  { "Packing [text]": "notes/packing" }
]);

assert.equal(chooseDensity({ notes: 1, items: 4, characters: 120 }), "regular");
assert.equal(chooseDensity({ notes: 3, items: 40, characters: 600 }), "dense");
assert.equal(chooseDensity({ notes: 4, items: 70, characters: 1000 }), "micro");

console.log("keep tests passed");

