import { Checkbox } from "primereact/checkbox";
import type { ShoppingIngredient } from "../../types";
import { IconButton } from "../atoms";

interface ShoppingItemProps {
  /**
   * The line to render. Typed as the fields a shopping line needs rather than
   * `ShoppingIngredient` itself, so standalone items — which carry an `id`
   * instead of an `ingredient_id` — render through the same row.
   */
  ingredient: Pick<ShoppingIngredient, "name" | "quantity" | "unit" | "checked">;
  /** Called when the checkbox is toggled. */
  onToggle: () => void;
  /** Called when the row's delete button is pressed. Omit to hide the button. */
  onRemove?: () => void;
}

/** A single checkable shopping-list line: checkbox + name and quantity. */
export function ShoppingItem({ ingredient, onToggle, onRemove }: ShoppingItemProps) {
  // Standalone items may be quantity-less ("Paper towels"), so drop the parts
  // that carry no information instead of rendering a bare "0".
  const qty = [ingredient.quantity || "", ingredient.unit]
    .filter(Boolean)
    .join(" ");

  return (
    <label className={`shopping-item${ingredient.checked ? " checked" : ""}`}>
      <Checkbox checked={ingredient.checked} onChange={onToggle} />
      <span className="item-text">
        <span className="item-name">{ingredient.name}</span>
        {qty && <span className="item-qty">{qty}</span>}
      </span>
      {onRemove && (
        <IconButton
          icon="pi pi-trash"
          severity="danger"
          ariaLabel="Delete item"
          onClick={onRemove}
        />
      )}
    </label>
  );
}
