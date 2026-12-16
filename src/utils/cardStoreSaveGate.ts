export const CARD_STORE_SAVED_TEXT = 'Store address saved.';
export const CARD_STORE_UNCONFIRMED_TEXT =
  'Store address was not confirmed as saved. An address already on file is not replaced.';
export const CARD_STORE_SAVE_WAIT_MS = 20000;

export type CardStoreSettle = 'saved' | 'unconfirmed';

export function cardStoreAfterAttempt(input: {
  reserved: boolean;
  confirmed: boolean;
  returned: boolean | null;
  current: boolean;
}): { markFailed: boolean; settle: CardStoreSettle | null } {
  if (input.confirmed) return { markFailed: false, settle: 'saved' };
  if (input.returned === true) return { markFailed: false, settle: null };
  return {
    markFailed: input.reserved,
    settle: input.reserved || input.current ? 'unconfirmed' : null,
  };
}

export function cardStoreSaveSettledNext(
  prev: CardStoreSettle | null,
  incoming: CardStoreSettle
): CardStoreSettle {
  return prev === 'saved' ? 'saved' : incoming;
}

export function cardStoreSaveTimerNeeded(input: {
  hasOwner: boolean;
  hasCardOnFile: boolean;
  draftHasAddressInput: boolean;
}): boolean {
  return input.hasOwner && input.hasCardOnFile && input.draftHasAddressInput;
}

export function cardStoreReleaseFailedKeys(
  sent: Set<string>,
  failed: Set<string>,
  owner: string
): number {
  const prefix = owner + '|';
  let released = 0;
  for (const key of Array.from(failed)) {
    if (!key.startsWith(prefix)) continue;
    failed.delete(key);
    sent.delete(key);
    released += 1;
  }
  return released;
}
