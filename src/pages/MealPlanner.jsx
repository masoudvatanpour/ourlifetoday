import { useState, useEffect } from "react";
import AppHeader from "../components/AppHeader";
import { openStudioFile } from "../lib/studio";
import { today, formatDateDisplay } from "../lib/dateUtils";
import {
  assign,
  groceries,
  mealCard,
  mealKey,
  readMeals,
  slots,
  weekOf,
} from "../lib/meals";
import Cookbook from "./Cookbook";
import "./meals.css";

export default function MealPlanner({ uid }) {
  const key = mealKey(uid);
  const [data, set] = useState(null),
    [status, message] = useState("Checking access…");
  useEffect(() => {
    const c = new AbortController();
    async function load() {
      const catalog = await openStudioFile("catalog", c.signal);
      if (c.signal.aborted) return;
      if (!catalog || !mealCard(catalog))
        return message("This app is unavailable for this account.");
      const { default: recipes } = await import("../lib/mealRecipes.json");
      if (c.signal.aborted) return;
      try {
        const saved = localStorage.getItem(key);
        set(
          saved === null
            ? { recipes, plan: [], log: [], shopping: [] }
            : readMeals(JSON.parse(saved)),
        );
        message("");
      } catch {
        message("Could not open saved meals. Browser data was left unchanged.");
      }
    }
    load().catch(() => {
      if (!c.signal.aborted) message("Could not load the planner.");
    });
    return () => c.abort();
  }, [key]);
  function save(change) {
    try {
      const next = readMeals({ ...data, ...change });
      localStorage.setItem(key, JSON.stringify(next));
      set(next);
      message("");
      return true;
    } catch {
      message("Could not save changes. Check browser storage and try again.");
      return false;
    }
  }
  return (
    <>
      <AppHeader title={data ? "Meal Planner" : "My Studio"} />
      <main className="meals mx-auto max-w-3xl p-4">
        {status && (
          <p role="status">
            {status}{" "}
            {status.startsWith("Could not load") && (
              <button onClick={() => location.reload()}>Retry</button>
            )}
          </p>
        )}
        {data && <Kitchen {...{ data, save, message }} />}
      </main>
    </>
  );
}
const blank = {
  name: "",
  emoji: "🍽️",
  cuisine: "",
  prepTime: 0,
  cookTime: 0,
  servings: 4,
  frequencyDays: 7,
  ingredients: [],
  steps: [],
  notes: "",
};
const short = (d) =>
  new Date(d + "T12:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
export function Kitchen({ data, save, message }) {
  const { recipes, plan, shopping, log } = data;
  const [offset, move] = useState(0),
    [tab, select] = useState("Week"),
    [query, search] = useState("");
  const [id, view] = useState(null),
    [editing, edit] = useState(false);
  const now = today(),
    week = weekOf(now, offset),
    range = short(week[0]) + " – " + short(week[6]);
  const recipe = recipes.find((r) => r.id === id);
  const last = log.filter((l) => l.recipeId === id).at(-1);
  function open(next, recipeId = null) {
    if (editing && !confirm("Discard recipe changes?")) return;
    select(next);
    view(recipeId);
    edit(false);
    window.scrollTo(0, 0);
  }
  async function restore(file) {
    if (!file) return;
    try {
      const next = readMeals(JSON.parse(await file.text()));
      if (
        confirm(
          "Replace all meals, recipes, cooking history and groceries on this device with this backup?",
        ) &&
        save(next)
      )
        open("Week");
    } catch {
      message("Invalid meal backup. No changes were made.");
    }
  }
  function backup() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(data)], { type: "application/json" }),
    );
    a.download = "meals-" + now + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  return (
    <>
      <nav aria-label="Meal planner">
        {["Week", "Recipes", "Cookbook", "Shopping"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => open(t)}>
            {t}
          </button>
        ))}
      </nav>
      {tab !== "Recipes" && tab !== "Cookbook" && (
        <div className="flex items-center justify-between gap-2 my-3">
          <button aria-label="Previous week" onClick={() => move(offset - 1)}>
            ←
          </button>
          <div className="text-center">
            <strong aria-live="polite">{range}</strong>
            {offset !== 0 && (
              <button className="block mx-auto" onClick={() => move(0)}>
                This week
              </button>
            )}
          </div>
          <button aria-label="Next week" onClick={() => move(offset + 1)}>
            →
          </button>
        </div>
      )}
      {tab === "Week" && (
        <div className="grid gap-3 md:grid-cols-2">
          {week.map((d) => (
            <section key={d}>
              <h2>
                {d === now ? "Today · " : ""}
                {formatDateDisplay(d)}
              </h2>
              {slots.map((meal) => {
                const value =
                  plan.find((p) => p.date === d && p.meal === meal)?.recipeId ||
                  "";
                return (
                  <div className="flex items-center gap-1 mt-2" key={meal}>
                    <label
                      className="capitalize w-20 shrink-0"
                      htmlFor={d + meal}
                    >
                      {meal}
                    </label>
                    <select
                      className="min-w-0 flex-1"
                      id={d + meal}
                      aria-label={d + " " + meal}
                      value={value}
                      onChange={(e) =>
                        save({ plan: assign(plan, d, meal, e.target.value) })
                      }
                    >
                      <option value="">No meal</option>
                      {recipes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.emoji} {r.name}
                        </option>
                      ))}
                    </select>
                    {value && (
                      <button
                        aria-label={
                          "View " + recipes.find((r) => r.id === value).name
                        }
                        onClick={() => open("Recipes", value)}
                      >
                        ›
                      </button>
                    )}
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      )}
      {tab === "Recipes" &&
        (editing ? (
          <Editor
            recipe={recipe || blank}
            cancel={() => edit(false)}
            submit={(r) => {
              if (
                save({
                  recipes: recipe
                    ? recipes.map((x) => (x.id === id ? r : x))
                    : [...recipes, r],
                })
              ) {
                edit(false);
                view(r.id);
              }
            }}
          />
        ) : recipe ? (
          <section>
            <button onClick={() => open("Recipes")}>← All recipes</button>
            <h2>
              {recipe.emoji} {recipe.name}
            </h2>
            <p>
              {recipe.cuisine} · Serves {recipe.servings} · {recipe.prepTime}{" "}
              min prep · {recipe.cookTime} min cooking
            </p>
            <p>
              Every {recipe.frequencyDays} days ·{" "}
              {last
                ? "Last cooked " + today(new Date(last.cookedAt))
                : "No cooks logged"}
            </p>
            <h3>Ingredients</h3>
            {recipe.ingredients.map((i, n) => (
              <p key={n}>
                {i.quantity} {i.name}
              </p>
            ))}
            <h3>Instructions</h3>
            <ol className="list-decimal pl-5">
              {recipe.steps.map((s, n) => (
                <li key={n}>{s}</li>
              ))}
            </ol>
            <p className="my-3 whitespace-pre-wrap">{recipe.notes}</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const meal = e.target.slotName.value;
                const existing = plan.find(
                  (p) => p.date === now && p.meal === meal,
                );
                if (
                  existing &&
                  existing.recipeId !== id &&
                  !confirm("Replace today’s " + meal + "?")
                )
                  return;
                save({
                  log: [
                    ...log,
                    { recipeId: id, cookedAt: new Date().toISOString() },
                  ],
                  plan: meal ? assign(plan, now, meal, id) : plan,
                });
              }}
            >
              <select name="slotName" aria-label="Add to today’s plan">
                <option value="">Log only</option>
                {slots.map((s) => (
                  <option key={s} value={s}>
                    Today’s {s}
                  </option>
                ))}
              </select>{" "}
              <button className="primary">Log cooked today</button>
            </form>
            <button onClick={() => edit(true)}>Edit recipe</button>{" "}
            <button
              onClick={() => {
                if (
                  confirm(
                    "Delete this recipe, its planned meals and cooking history?",
                  ) &&
                  save({
                    recipes: recipes.filter((r) => r.id !== id),
                    plan: plan.filter((p) => p.recipeId !== id),
                    log: log.filter((l) => l.recipeId !== id),
                  })
                )
                  open("Recipes");
              }}
            >
              Delete recipe
            </button>
          </section>
        ) : (
          <>
            <div className="flex gap-2 my-3">
              <input
                className="min-w-0 flex-1"
                type="search"
                aria-label="Search recipes"
                placeholder="Search recipes or cuisine"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <button className="primary" onClick={() => edit(true)}>
                New recipe
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {recipes
                .filter((r) =>
                  (r.name + " " + r.cuisine)
                    .toLowerCase()
                    .includes(query.trim().toLowerCase()),
                )
                .map((r) => (
                  <button
                    className="text-left"
                    key={r.id}
                    onClick={() => open("Recipes", r.id)}
                  >
                    {r.emoji} {r.name}
                    <small className="block">
                      {r.cuisine} · {r.prepTime + r.cookTime} min
                    </small>
                  </button>
                ))}
            </div>
          </>
        ))}
      {tab === "Cookbook" && <Cookbook />}
      {tab === "Shopping" && (
        <section>
          <button
            onClick={() => save({ shopping: groceries(data, week) })}
            disabled={!plan.some((p) => week.includes(p.date))}
          >
            Add ingredients from this week
          </button>
          <form
            className="flex gap-2 my-3"
            onSubmit={(e) => {
              e.preventDefault();
              const name = e.target.item.value.trim();
              if (
                name &&
                save({ shopping: [...shopping, { name, checked: false }] })
              )
                e.target.reset();
            }}
          >
            <input
              className="min-w-0 flex-1"
              name="item"
              aria-label="Grocery item"
              placeholder="Grocery item"
              required
            />
            <button className="primary">Add</button>
          </form>
          {!shopping.length && <p>Your shopping list is empty.</p>}
          {shopping.map((i, n) => (
            <label className="flex gap-2 items-center min-h-11" key={n}>
              <input
                type="checkbox"
                checked={i.checked}
                onChange={() =>
                  save({
                    shopping: shopping.map((v, j) =>
                      j === n ? { ...v, checked: !v.checked } : v,
                    ),
                  })
                }
              />
              <span className={i.checked ? "line-through" : ""}>
                {i.quantity} {i.name}
              </span>
            </label>
          ))}
          {shopping.some((i) => i.checked) && (
            <button
              onClick={() =>
                save({ shopping: shopping.filter((i) => !i.checked) })
              }
            >
              Clear checked items
            </button>
          )}
        </section>
      )}
      {!editing && (
        <details className="my-5">
          <summary>Backup & restore</summary>
          <p>
            Saved in this browser for your account. Anyone with access to
            browser storage can read these meals.
          </p>
          <button onClick={backup}>Download backup</button>
          <label className="block">
            Import meal backup{" "}
            <input
              type="file"
              accept=".json"
              onChange={(e) => {
                restore(e.target.files[0]);
                e.target.value = "";
              }}
            />
          </label>
        </details>
      )}
    </>
  );
}
function Editor({ recipe, submit, cancel }) {
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fields = Object.fromEntries(new FormData(e.target));
        for (const k of ["servings", "prepTime", "cookTime", "frequencyDays"])
          fields[k] = Number(fields[k]);
        const lines = (s) =>
          s
            .split("\n")
            .map((x) => x.trim())
            .filter(Boolean);
        fields.steps = lines(fields.steps);
        fields.ingredients = lines(fields.ingredients).map((line) => {
          const [name, quantity = "", category = ""] = line
            .split("|")
            .map((s) => s.trim());
          return { name, quantity, category };
        });
        submit({ ...recipe, ...fields, id: recipe.id || crypto.randomUUID() });
      }}
    >
      {Object.entries({
        name: "Recipe name",
        emoji: "Emoji",
        cuisine: "Cuisine",
        servings: "Servings",
        prepTime: "Prep minutes",
        cookTime: "Cooking minutes",
        frequencyDays: "Repeat every (days)",
      }).map(([k, title]) => (
        <label key={k}>
          {title}
          <input
            className="block w-full"
            name={k}
            defaultValue={recipe[k]}
            required={k === "name" || typeof recipe[k] === "number"}
            type={typeof recipe[k] === "number" ? "number" : "text"}
            min={["servings", "frequencyDays"].includes(k) ? 1 : 0}
          />
        </label>
      ))}
      <label>
        Ingredients, one per line (name | quantity | category)
        <textarea
          rows="5"
          name="ingredients"
          defaultValue={recipe.ingredients
            .map((i) => [i.name, i.quantity, i.category].join(" | "))
            .join("\n")}
        />
      </label>
      <label>
        Instructions, one step per line
        <textarea
          rows="5"
          name="steps"
          defaultValue={recipe.steps.join("\n")}
        />
      </label>
      <label>
        Notes
        <textarea name="notes" defaultValue={recipe.notes} />
      </label>
      <button className="primary">Save recipe</button>
      <button type="button" onClick={cancel}>
        Cancel
      </button>
    </form>
  );
}
