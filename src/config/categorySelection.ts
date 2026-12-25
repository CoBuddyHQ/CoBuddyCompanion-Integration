import { AdminConfig } from './adminValues';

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
