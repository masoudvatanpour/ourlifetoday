import { localDateKey } from "./dateUtils.js";

export const mealPath = "/studio/meal-planner";
export const mealItem = (item) =>
  item.href === mealPath ||
  /meal planner/i.test(item.title || "") ||
  /^https:\/\/meals\.ourlifetoday\.com\/?$/.test(item.href);
export function mealCard(catalog) {
  const item = JSON.parse(catalog.content).find(mealItem);
  if (!item && !catalog.owner) return null;
  return {
    title: item?.title || "Meal Planner",
    href: mealPath,
    icon: "ChefHat",
    color: "#ffe2ba",
    detail: "Recipes, weekly meals and groceries",
    privateOnly: true,
  };
}
export const mealKey = (uid) => "olt:meals:v1:" + uid;
export const slots = ["breakfast", "lunch", "dinner"];
export function weekOf(day, offset = 0) {
  const start = new Date(day + "T12:00:00");
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + offset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return localDateKey(d);
  });
}
export function assign(plan, date, meal, recipeId) {
  const rest = plan.filter((p) => p.date !== date || p.meal !== meal);
  return recipeId ? [...rest, { date, meal, recipeId }] : rest;
}
export function groceries({ recipes, plan, shopping }, week) {
  const result = shopping.slice();
  const names = new Set(result.map((i) => i.name.trim().toLowerCase()));
  for (const recipe of recipes) {
    if (!plan.some((p) => week.includes(p.date) && p.recipeId === recipe.id))
      continue;
    for (const { name, quantity, category } of recipe.ingredients) {
      const key = name.trim().toLowerCase();
      if (names.has(key)) continue;
      names.add(key);
      result.push({ name, quantity, category, checked: false });
    }
  }
  return result;
}
export function readMeals(input) {
  function list(name, legacy, valid) {
    let value = input[name] ?? input[legacy];
    if (typeof value === "string") value = JSON.parse(value);
    if (!Array.isArray(value) || !value.every(valid))
      throw Error("Invalid " + name);
    return value;
  }
  const str = (value) => typeof value === "string";
  const ingredient = (i) =>
    str(i.name) &&
    !!i.name.trim() &&
    str(i.quantity ?? "") &&
    str(i.category ?? "");
  const recipes = list(
    "recipes",
    "mp_recipes",
    (r) =>
      str(r.id) &&
      r.id &&
      str(r.name) &&
      r.name.trim() &&
      ["emoji", "cuisine", "notes"].every((k) => str(r[k] ?? "")) &&
      ["servings", "prepTime", "cookTime", "frequencyDays"].every((k) =>
        Number.isFinite(r[k] ?? 0),
      ) &&
      Array.isArray(r.ingredients) &&
      r.ingredients.every(ingredient) &&
      Array.isArray(r.steps) &&
      r.steps.every(str),
  );
  const ids = new Set(recipes.map((r) => r.id));
  if (ids.size !== recipes.length) throw Error("Duplicate recipe");
  const plan = list(
    "plan",
    "mp_plan",
    (p) => ids.has(p.recipeId) && slots.includes(p.meal) && str(p.date),
  );
  const log = list(
    "log",
    "mp_cook_log",
    (p) =>
      str(p.recipeId) &&
      str(p.cookedAt) &&
      Number.isFinite(Date.parse(p.cookedAt)),
  );
  const shopping = list(
    "shopping",
    "mp_shopping",
    (i) => ingredient(i) && typeof i.checked === "boolean",
  );
  return { recipes, plan, log, shopping };
}
