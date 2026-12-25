import { AdminConfig, formatCategoryLabel } from './adminValues';

/** Use current server limits, falling back to the published default. */
export function categorySelectionLimits() {
  const {min, max} = AdminConfig.companionCategorySelectionLimits;
  return Number.isInteger(min) && Number.isInteger(max) && min >= 1 && max >= min
    ? {min, max} : {min: 1, max: 3};
}
export function categorySelectionValid(ids: readonly string[] | undefined): boolean {
  const {min, max} = categorySelectionLimits();
  return !!ids && ids.length >= min && ids.length <= max &&
    ids.every(id => typeof id === 'string' && id.trim().length > 0) &&
    new Set(ids).size === ids.length;
}

export interface CategoryChoice { id: string; label: string; icon: string; }

/** Profile responses can hold canonical backend enum slugs while master data uses
 * admin IDs. Never hide selected saved values: every selected ID must be rendered
 * as a removable choice, even if no longer present in the current catalog.
 * No silent migration, truncation or automatic save. Selected values appear first.
 */
export function categoryChoicesWithSaved(
  catalog: Record<string, {label: string; icon: string}>,
  selected: readonly string[],
): CategoryChoice[] {
  const savedIds = new Set(selected);
  const saved = Array.from(savedIds).map(id => ({
    id,
    label: catalog[id]?.label ?? formatCategoryLabel(id),
    icon: catalog[id]?.icon ?? 'category',
  }));
  return [
    ...saved,
    ...Object.entries(catalog).filter(([id]) => !savedIds.has(id))
      .map(([id, entry]) => ({id, label: entry.label, icon: entry.icon})),
  ];
}
