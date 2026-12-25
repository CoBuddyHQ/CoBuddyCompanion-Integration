import { categoryChoicesWithSaved, categorySelectionLimits, categorySelectionValid } from '../config/categorySelection';

const catalog = {
  'INT-11': { label: 'Board Games', icon: 'casino' },
  'INT-1': { label: 'Art Galleries', icon: 'palette' },
  'INT-2': { label: 'Coffee', icon: 'local-cafe' },
};

describe('category selection recovery after profile hydration', () => {
  it('renders all saved backend enum values even with a different catalog ID set', () => {
    const selected = ['art_culture', 'cafe_conversation', 'city_walk', 'food_experience'];
    const original = [...selected];
    const choices = categoryChoicesWithSaved(catalog, selected);
    expect(choices.slice(0, 4).map(c => c.id)).toEqual(selected);
    expect(choices.filter(c => selected.includes(c.id))).toHaveLength(4);
    expect(selected).toEqual(original);
    expect(categorySelectionValid(selected)).toBe(false);
    const corrected = selected.filter(id => id !== choices[0].id);
    expect(corrected).toHaveLength(3);
    expect(categorySelectionValid(corrected)).toBe(true);
    expect(categoryChoicesWithSaved(catalog, corrected).some(c => c.id === choices[0].id)).toBe(false);
  });
  it('keeps exact selected catalog IDs and removes duplicate rows', () => {
    const choices = categoryChoicesWithSaved(catalog, ['INT-2', 'INT-2', 'city_walk']);
    expect(choices[0]).toEqual({id: 'INT-2', label: 'Coffee', icon: 'local-cafe'});
    expect(new Set(choices.map(c => c.id)).size).toBe(choices.length);
  });
  it('still exposes all saved options if master data is missing or has changed', () => {
    const saved = Array.from({length: categorySelectionLimits().max + 1}, (_, n) => 'previous_' + n);
    expect(categoryChoicesWithSaved({}, saved).map(c => c.id)).toEqual(saved);
    expect(categoryChoicesWithSaved(catalog, []).map(c => c.id)).toEqual(Object.keys(catalog));
  });
});
