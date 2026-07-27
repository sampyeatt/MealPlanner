import type { IngredientDraft } from "../../types";
import { IconButton, NumberInput, TextInput } from "../atoms";

interface IngredientRowProps {
  /** The ingredient to display. */
  ingredient: IngredientDraft;
  /**
   * Called with the changed field when the row is edited. Omit to render the
   * row as static text instead of inputs.
   */
  onChange?: (patch: Partial<IngredientDraft>) => void;
  /** Called when the row's remove button is pressed. Omit to hide the button. */
  onRemove?: () => void;
}

/**
 * One ingredient line (name + "qty unit") with a remove button. With `onChange`
 * the three fields become inputs so an already-added ingredient can be
 * corrected in place; without it the row is plain text (the view-meal modal).
 */
export function IngredientRow({ ingredient, onChange, onRemove }: IngredientRowProps) {
  return (
    <div className="ingredient-row">
      {onChange ? (
        <>
          <TextInput
            className="ing-input-name"
            placeholder="Ingredient"
            aria-label="Ingredient name"
            value={ingredient.name}
            onChange={(e) => onChange({ name: e.target.value })}
          />
          <NumberInput
            className="ing-input-qty"
            placeholder="Qty"
            aria-label="Quantity"
            value={ingredient.quantity}
            onValueChange={(e) => onChange({ quantity: e.value ?? 0 })}
            minFractionDigits={0}
            maxFractionDigits={2}
          />
          <TextInput
            className="ing-input-unit"
            placeholder="Unit"
            aria-label="Unit"
            value={ingredient.unit}
            onChange={(e) => onChange({ unit: e.target.value })}
          />
        </>
      ) : (
        <>
          <span className="ing-name">{ingredient.name}</span>
          <span className="ing-qty">{`${ingredient.quantity} ${ingredient.unit}`}</span>
        </>
      )}
      {onRemove && (
        <div className="ing-actions">
          <IconButton
            icon="pi pi-trash"
            severity="danger"
            ariaLabel="Remove ingredient"
            onClick={onRemove}
          />
        </div>
      )}
    </div>
  );
}
