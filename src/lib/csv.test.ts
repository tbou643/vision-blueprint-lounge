/// <reference types="node" />
import assert from "node:assert/strict";
import test from "node:test";
import { csvCell, toCsv } from "./csv";

test("neutralizes values a spreadsheet would run as formulas", () => {
  for (const v of ['=HYPERLINK("http://x")', "+1+1", "-2+3", "@SUM(A1)", "\tcmd", "\rcmd"]) {
    assert.ok(csvCell(v).startsWith(`"'`), `not neutralized: ${JSON.stringify(v)}`);
  }
});

test("keeps normal text and numbers unchanged apart from quoting", () => {
  assert.equal(csvCell("Jane Doe"), '"Jane Doe"');
  assert.equal(csvCell(250), '"250"');
  assert.equal(csvCell(null), '""');
});

test("doubles embedded quotes", () => {
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
});

test("builds rows in header order", () => {
  assert.equal(toCsv(["a", "b"], [{ b: "=1", a: "x" }]), '"a","b"\n"x","\'=1"');
});
