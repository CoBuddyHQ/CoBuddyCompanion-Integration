import AsyncStorage from '@react-native-async-storage/async-storage';

export interface PendingCompanionProfileEdit {
  displayName?: string;
  tagline?: string;
  bio?: string;
  city?: string;
  updatedAt: string;
}

const getKey = (companionId: string) => `@cobuddy_companion_pending_edit_${companionId}`;

export async function getPendingCompanionProfileEdit(
  companionId?: string | null,
): Promise<PendingCompanionProfileEdit | null> {
  if (!companionId) return null;
  try {
    const raw = await AsyncStorage.getItem(getKey(companionId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as PendingCompanionProfileEdit) : null;
  } catch {
    return null;
  }
}

export async function savePendingCompanionProfileEdit(
  companionId: string | undefined | null,
  patch: Partial<PendingCompanionProfileEdit>,
): Promise<PendingCompanionProfileEdit | null> {
  if (!companionId) return null;
  const existing = (await getPendingCompanionProfileEdit(companionId)) || {};
  const next: PendingCompanionProfileEdit = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(getKey(companionId), JSON.stringify(next));
  return next;
}

export async function clearPendingCompanionProfileEdit(
  companionId?: string | null,
): Promise<void> {
  if (!companionId) return;
  try {
    await AsyncStorage.removeItem(getKey(companionId));
  } catch {
    // Best-effort cleanup
  }
}
