import { getDb } from "./db";
import type {
  Ingredient,
  Meal,
  MealWithIngredients,
  ShoppingListEntry,
  StandaloneItem,
  WeekPlanEntry,
} from "./types";

// Local-SQLite data layer (Capacitor). Every SQL statement in the app lives
// here as a plain async function; the react-query hooks in `hooks/api.ts` call
// these, and the connection they run on is opened in `db.ts`.

const rows = <T>(values: unknown[] | undefined): T[] => (values as T[]) ?? [];

// --- Meals ---------------------------------------------------------------

// One flat row per (meal, ingredient); meals with no ingredients still return a
// single row with the ingredient columns NULL (LEFT JOIN). Ordered so rows for
// the same meal are contiguous and ready to group in insertion order.
type MealIngredientRow = {
  id: number;
  name: string;
  description: string;
  recipe_url: string;
  ing_id: number | null;
  ing_name: string | null;
  ing_quantity: number | null;
  ing_unit: string | null;
};

export const getMeals = async (): Promise<MealWithIngredients[]> => {
  const res = await getDb().query(
    `SELECT m.id, m.name, m.description, m.recipe_url,
            i.id AS ing_id, i.name AS ing_name,
            i.quantity AS ing_quantity, i.unit AS ing_unit
     FROM meals m
     LEFT JOIN ingredients i ON i.meal_id = m.id
     ORDER BY m.name, i.name`,
  );

  const byId = new Map<number, MealWithIngredients>();
  for (const r of rows<MealIngredientRow>(res.values)) {
    let meal = byId.get(r.id);
    if (!meal) {
      meal = {
        id: r.id,
        name: r.name,
        description: r.description,
        recipe_url: r.recipe_url,
        ingredients: [],
      };
      byId.set(r.id, meal);
    }
    if (r.ing_id != null) {
      meal.ingredients.push({
        id: r.ing_id,
        meal_id: r.id,
        name: r.ing_name ?? "",
        quantity: r.ing_quantity ?? 0,
        unit: r.ing_unit ?? "",
      });
    }
  }
  return [...byId.values()];
};

export const createMeal = async (
  name: string,
  description: string,
  recipe_url: string,
): Promise<Meal> => {
  const res = await getDb().run(
    "INSERT INTO meals (name, description, recipe_url) VALUES (?, ?, ?)",
    [name, description, recipe_url],
  );
  return { id: res.changes?.lastId ?? -1, name, description, recipe_url };
};

export const updateMeal = async (
  id: number,
  name: string,
  description: string,
  recipe_url: string,
): Promise<void> => {
  await getDb().run(
    "UPDATE meals SET name = ?, description = ?, recipe_url = ? WHERE id = ?",
    [name, description, recipe_url, id],
  );
};

export const deleteMeal = async (id: number): Promise<void> => {
  await getDb().run("DELETE FROM meals WHERE id = ?", [id]);
};

// --- Ingredients ---------------------------------------------------------

export const addIngredient = async (
  meal_id: number,
  name: string,
  quantity: number,
  unit: string,
): Promise<Ingredient> => {
  const res = await getDb().run(
    "INSERT INTO ingredients (meal_id, name, quantity, unit) VALUES (?, ?, ?, ?)",
    [meal_id, name, quantity, unit],
  );
  return { id: res.changes?.lastId ?? -1, meal_id, name, quantity, unit };
};

export const deleteIngredient = async (id: number): Promise<void> => {
  await getDb().run("DELETE FROM ingredients WHERE id = ?", [id]);
};

// --- Week plan -----------------------------------------------------------

export const getWeekPlan = async (): Promise<WeekPlanEntry[]> => {
  const res = await getDb().query(
    `SELECT wp.id, wp.meal_id, wp.day_of_week, m.name AS meal_name
     FROM week_plan wp JOIN meals m ON wp.meal_id = m.id
     ORDER BY wp.day_of_week`,
  );
  return rows<WeekPlanEntry>(res.values);
};

export const addToWeekPlan = async (
  meal_id: number,
  day_of_week: number,
): Promise<WeekPlanEntry> => {
  const db = getDb();
  const res = await db.run(
    "INSERT INTO week_plan (meal_id, day_of_week) VALUES (?, ?)",
    [meal_id, day_of_week],
  );
  const nameRes = await db.query("SELECT name FROM meals WHERE id = ?", [
    meal_id,
  ]);
  const meal_name = rows<{ name: string }>(nameRes.values)[0]?.name ?? "";
  return { id: res.changes?.lastId ?? -1, meal_id, day_of_week, meal_name };
};

export const removeFromWeekPlan = async (id: number): Promise<void> => {
  await getDb().run("DELETE FROM week_plan WHERE id = ?", [id]);
};

// --- Shopping list -------------------------------------------------------

// One flat row per (meal, ingredient) across the whole shopping list, with each
// ingredient's checked state resolved by the LEFT JOIN. Meals with no
// ingredients still yield one row (ingredient columns NULL).
type ShoppingRow = {
  meal_id: number;
  meal_name: string;
  ingredient_id: number | null;
  ing_name: string | null;
  ing_quantity: number | null;
  ing_unit: string | null;
  checked: number;
};

export const getShoppingList = async (): Promise<ShoppingListEntry[]> => {
  const res = await getDb().query(
    `SELECT sl.meal_id, m.name AS meal_name,
            i.id AS ingredient_id, i.name AS ing_name,
            i.quantity AS ing_quantity, i.unit AS ing_unit,
            (sc.ingredient_id IS NOT NULL) AS checked
     FROM shopping_list sl
     JOIN meals m ON sl.meal_id = m.id
     LEFT JOIN ingredients i ON i.meal_id = sl.meal_id
     LEFT JOIN shopping_checks sc ON sc.ingredient_id = i.id
     ORDER BY m.name, i.name`,
  );

  const byMeal = new Map<number, ShoppingListEntry>();
  for (const r of rows<ShoppingRow>(res.values)) {
    let entry = byMeal.get(r.meal_id);
    if (!entry) {
      entry = { meal_id: r.meal_id, meal_name: r.meal_name, ingredients: [] };
      byMeal.set(r.meal_id, entry);
    }
    if (r.ingredient_id != null) {
      entry.ingredients.push({
        ingredient_id: r.ingredient_id,
        name: r.ing_name ?? "",
        quantity: r.ing_quantity ?? 0,
        unit: r.ing_unit ?? "",
        checked: !!r.checked,
      });
    }
  }
  return [...byMeal.values()];
};

export const addToShoppingList = async (meal_id: number): Promise<void> => {
  await getDb().run("INSERT OR IGNORE INTO shopping_list (meal_id) VALUES (?)", [
    meal_id,
  ]);
};

/**
 * Drops a meal from the list, clearing the checked state of its ingredients on
 * the way out. `shopping_checks` rows only cascade when the *ingredient* is
 * deleted, so without this an item ticked off, removed, and re-added would come
 * back already checked.
 */
export const removeFromShoppingList = async (
  meal_id: number,
): Promise<void> => {
  const db = getDb();
  await db.run(
    `DELETE FROM shopping_checks
     WHERE ingredient_id IN (SELECT id FROM ingredients WHERE meal_id = ?)`,
    [meal_id],
  );
  await db.run("DELETE FROM shopping_list WHERE meal_id = ?", [meal_id]);
};

export const toggleIngredientCheck = async (
  ingredient_id: number,
): Promise<boolean> => {
  const db = getDb();
  const res = await db.query(
    "SELECT COUNT(*) AS c FROM shopping_checks WHERE ingredient_id = ?",
    [ingredient_id],
  );
  const c = rows<{ c: number }>(res.values)[0]?.c ?? 0;
  if (c > 0) {
    await db.run("DELETE FROM shopping_checks WHERE ingredient_id = ?", [
      ingredient_id,
    ]);
    return false;
  }
  await db.run("INSERT INTO shopping_checks (ingredient_id) VALUES (?)", [
    ingredient_id,
  ]);
  return true;
};

export const clearShoppingList = async (): Promise<void> => {
  const db = getDb();
  await db.run("DELETE FROM shopping_list", []);
  await db.run("DELETE FROM shopping_checks", []);
  await db.run("DELETE FROM shopping_items", []);
};

// --- Standalone shopping items -------------------------------------------

type StandaloneItemRow = Omit<StandaloneItem, "checked"> & { checked: number };

export const getStandaloneItems = async (): Promise<StandaloneItem[]> => {
  const res = await getDb().query(
    "SELECT id, name, quantity, unit, checked FROM shopping_items ORDER BY id",
  );
  return rows<StandaloneItemRow>(res.values).map((r) => ({
    ...r,
    checked: !!r.checked,
  }));
};

export const addStandaloneItem = async (
  name: string,
  quantity: number,
  unit: string,
): Promise<StandaloneItem> => {
  const res = await getDb().run(
    "INSERT INTO shopping_items (name, quantity, unit) VALUES (?, ?, ?)",
    [name, quantity, unit],
  );
  return {
    id: res.changes?.lastId ?? -1,
    name,
    quantity,
    unit,
    checked: false,
  };
};

export const deleteStandaloneItem = async (id: number): Promise<void> => {
  await getDb().run("DELETE FROM shopping_items WHERE id = ?", [id]);
};

/** Flips the item's checked flag in place; returns its new value. */
export const toggleStandaloneItemCheck = async (
  id: number,
): Promise<boolean> => {
  const db = getDb();
  await db.run(
    "UPDATE shopping_items SET checked = NOT checked WHERE id = ?",
    [id],
  );
  const res = await db.query(
    "SELECT checked FROM shopping_items WHERE id = ?",
    [id],
  );
  return !!rows<{ checked: number }>(res.values)[0]?.checked;
};
