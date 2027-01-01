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
