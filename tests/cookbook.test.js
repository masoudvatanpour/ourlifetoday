import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chapters } from "../src/lib/cookbook.js";

test("cookbook chapters are generic, attributed, and complete", () => {
  assert.deepEqual(chapters.map((c) => c.id), ["brisket", "cheesecakes", "koobideh"]);
  for (const chapter of chapters) {
    assert.ok(chapter.image.startsWith("data:image/webp;base64,"));
    assert.ok(chapter.sections.length >= 2);
    for (const section of chapter.sections) assert.ok(section.items.length >= 1);
  }
  const text = JSON.stringify(chapters);
  assert.match(text, /instagram\.com\/reel\//);
  assert.doesNotMatch(text, /tofale|nokhidi|OWNER_UUID/);
});

test("cookbook notes migration is owner-RLS only", () => {
  const sql = readFileSync(
    new URL("../supabase/migrations/20270101180000_cookbook_notes.sql", import.meta.url),
    "utf8",
  );
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all .* from public, anon, authenticated/);
  assert.match(sql, /auth\.uid\(\)\) = owner_id/);
});

test("brisket leads with the 250°F cook and a continuous wrapped rest", () => {
  const [cook, rest, variations] = chapters.find((c) => c.id === "brisket").sections;
  assert.match(cook.heading, /Primary method.*250°F/);
  assert.match(cook.items.join(" "), /fat side down.*160°F.*wrap.*fat side up.*250°F.*195°F.*flat/);
  assert.match(rest.heading, /wrapped.*1–2 hours total/);
  assert.match(rest.items.join(" "), /20–30 minutes.*160°F.*170°F.*140°F.*Unwrap only/);
  assert.match(variations.items.join(" "), /350°F/);
});
