import { useRef, useState } from "react";
import type { StandaloneItem } from "../../types";
import { IngredientForm, ShoppingItem } from "../molecules";

interface StandaloneItemsSectionProps {
  /** The one-off items currently on the list. */
  items: StandaloneItem[];
  onToggle: (id: number) => void;
  onRemove: (id: number) => void;
  /** Called with a trimmed, non-empty item when "+" is pressed. */
  onAdd: (item: { name: string; quantity: number; unit: string }) => void;
}

/**
 * The "Other Items" block: things added straight to the shopping list without
 * a meal behind them, plus the row that creates them. Unlike the per-meal
 * sections this one renders even when it has no items — the entry row is the
 * only way to add one, so it has to survive an empty list.
 */
export function StandaloneItemsSection({
  items,
  onToggle,
  onRemove,
  onAdd,
}: StandaloneItemsSectionProps) {
  const [name, setName] = useState("");
  const [qty, setQty] = useState<number | null>(null);
  const [unit, setUnit] = useState("");
  const nameRef = useRef<HTMLInputElement>(null);

  // Quantity and unit are both optional here ("Paper towels" is a valid item);
  // only the name has to be filled in.
  const add = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onAdd({ name: trimmed, quantity: qty ?? 0, unit: unit.trim() });
    setName("");
    setQty(null);
    setUnit("");
    nameRef.current?.focus();
  };

  const allChecked = items.length > 0 && items.every((i) => i.checked);

  return (
    <div className={`shopping-section${allChecked ? " all-checked" : ""}`}>
      <div className="shopping-section-header">
        <h3>Other Items</h3>
      </div>
      {items.length > 0 && (
        <div className="shopping-items">
          {items.map((item) => (
            <ShoppingItem
              key={item.id}
              ingredient={item}
              onToggle={() => onToggle(item.id)}
              onRemove={() => onRemove(item.id)}
            />
          ))}
        </div>
      )}
      <div className="standalone-add">
        <IngredientForm
          name={name}
          qty={qty}
          unit={unit}
          nameRef={nameRef}
          namePlaceholder="Item"
          addLabel="Add item"
          onName={setName}
          onQty={setQty}
          onUnit={setUnit}
          onAdd={add}
        />
      </div>
    </div>
  );
}
