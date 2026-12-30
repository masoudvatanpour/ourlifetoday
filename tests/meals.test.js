import test from "node:test";
import assert from "node:assert/strict";
import {
  mealCard,
  mealKey,
  mealPath,
  weekOf,
  assign,
  groceries,
  readMeals,
} from "../src/lib/meals.js";
import { returnRoute } from "../src/lib/returnRoute.js";
import recipes from "../src/lib/mealRecipes.json" with { type: "json" };
test("meal destination requires owner or authorized catalog and exact return path", () => {
  assert.equal(mealCard({ content: "[]" }), null);
  assert.equal(mealCard({ owner: true, content: "[]" }).href, mealPath);
  assert.equal(
    mealCard({
      content:
        '[{"title":"Kids and Family Meal Planner","href":"https://old.invalid"}]',
    }).href,
    mealPath,
  );
  assert.equal(returnRoute(mealPath + "/"), mealPath);
  assert.equal(returnRoute(mealPath + "?next=foo"), "/apps/");
  assert.notEqual(mealKey("a"), mealKey("b"));
});
test("meal backups, slot replacement and weekly grocery deduplication", () => {
  const data = readMeals({
    mp_recipes: JSON.stringify(recipes),
    mp_plan: [],
    mp_cook_log: [],
    mp_shopping: [],
  });
  assert.deepEqual(readMeals(JSON.parse(JSON.stringify(data))), data);
  assert.throws(() => readMeals({ ...data, recipes: [{}] }));
  const week = weekOf("2027-01-03");
  assert.equal(week[0], "2026-12-28");
  data.plan = assign(
    assign([], week[0], "lunch", "r2"),
    week[0],
    "lunch",
    "r1",
  );
  assert.equal(data.plan.length, 1);
  assert.deepEqual(groceries(data, weekOf(week[0], 1)), []);
  data.shopping = groceries(data, week);
  assert.equal(data.shopping.length, recipes[0].ingredients.length);
  assert.deepEqual(groceries(data, week), data.shopping);
  assert.deepEqual(assign(data.plan, week[0], "lunch", ""), []);
});
