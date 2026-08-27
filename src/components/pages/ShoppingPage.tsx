import { Button } from "primereact/button";
import {
  useAddStandaloneItem,
  useClearShoppingList,
  useDeleteStandaloneItem,
  useRemoveFromShoppingList,
  useShoppingList,
  useStandaloneItems,
  useToggleIngredientCheck,
  useToggleStandaloneItemCheck,
} from "../../hooks/api";
import { EmptyState } from "../atoms";
import { ShoppingProgress } from "../molecules";
import { ShoppingSection, StandaloneItemsSection } from "../organisms";
import { ViewLayout } from "../templates";

/** The shopping-list page: overall progress, one-off items, a section per meal. */
export function ShoppingPage() {
  const { data: shoppingList = [] } = useShoppingList();
  const { data: standaloneItems = [] } = useStandaloneItems();
  const toggleIngredientCheck = useToggleIngredientCheck();
  const removeFromShoppingList = useRemoveFromShoppingList();
  const clearShoppingList = useClearShoppingList();
  const addStandaloneItem = useAddStandaloneItem();
  const deleteStandaloneItem = useDeleteStandaloneItem();
  const toggleStandaloneItemCheck = useToggleStandaloneItemCheck();

  const onToggle = (ingredientId: number) =>
    toggleIngredientCheck.mutate(ingredientId);

  const onRemoveMeal = (mealId: number) =>
    removeFromShoppingList.mutate(mealId);

  const onClear = () => clearShoppingList.mutate();

  // Progress counts one-off items alongside the meals' ingredients — they are
  // all just things to buy.
  const total =
    shoppingList.reduce((s, e) => s + e.ingredients.length, 0) +
    standaloneItems.length;
  const checked =
    shoppingList.reduce(
      (s, e) => s + e.ingredients.filter((i) => i.checked).length,
      0,
    ) + standaloneItems.filter((i) => i.checked).length;

  return (
    <ViewLayout
      title="Shopping List"
      actions={
        total > 0 && (
          <Button
            label="Clear All"
            text
            severity="secondary"
            onClick={onClear}
          />
        )
      }
    >
      {total === 0 ? (
        <EmptyState
          message="Your shopping list is empty."
          hint='Add a one-off item below, or go to Meals and tap "Add to Shopping List".'
        />
      ) : (
        <ShoppingProgress checked={checked} total={total} />
      )}

      <div className="shopping-sections">
        <StandaloneItemsSection
          items={standaloneItems}
          onToggle={(id) => toggleStandaloneItemCheck.mutate(id)}
          onRemove={(id) => deleteStandaloneItem.mutate(id)}
          onAdd={(item) => addStandaloneItem.mutate(item)}
        />

        {shoppingList.map((entry) => (
          <ShoppingSection
            key={entry.meal_id}
            entry={entry}
            onToggle={onToggle}
            onRemoveMeal={onRemoveMeal}
          />
        ))}
      </div>
    </ViewLayout>
  );
}
