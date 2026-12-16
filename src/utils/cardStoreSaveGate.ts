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

export type CardStoreWriteStep =
  | 'start'
  | 'empty'
  | 'address'
  | 'card'
  | 'wallet'
  | 'owner'
  | 'sign'
  | 'sent'
  | 'response'
  | 'saved';

export type CardStoreWriteReport = { step: CardStoreWriteStep; status: number | null };

export const CARD_STORE_WRITE_ADDRESS_TEXT =
  'Store address not saved. Fill in street, city, province, postal code and country, then save again.';
export const CARD_STORE_WRITE_CARD_TEXT =
  'Store address not saved. The active merchant card could not be confirmed.';
export const CARD_STORE_WRITE_WALLET_TEXT =
  'Store address not saved. Unlock with the card owner account, then save again.';
export const CARD_STORE_WRITE_OWNER_TEXT =
  'Store address not saved. This account could not be confirmed as the card owner.';
export const CARD_STORE_WRITE_NOT_SENT_TEXT = 'Store address not saved. Nothing was sent.';
export const CARD_STORE_WRITE_NO_REPLY_TEXT =
  'Store address not confirmed. No valid reply from the server.';

export function cardStoreWriteStatusText(status: number): string {
  return 'Store address not saved. Server status ' + String(status) + '.';
}

export function cardStoreWriteNotice(
  ok: boolean,
  report: CardStoreWriteReport
): { kind: 'ok' | 'warn'; text: string } | null {
  if (ok) {
    if (report.step === 'saved') return { kind: 'ok', text: CARD_STORE_SAVED_TEXT };
    if (report.step === 'empty') return null;
    return { kind: 'warn', text: CARD_STORE_WRITE_NO_REPLY_TEXT };
  }
  switch (report.step) {
    case 'address':
      return { kind: 'warn', text: CARD_STORE_WRITE_ADDRESS_TEXT };
    case 'card':
      return { kind: 'warn', text: CARD_STORE_WRITE_CARD_TEXT };
    case 'wallet':
      return { kind: 'warn', text: CARD_STORE_WRITE_WALLET_TEXT };
    case 'owner':
      return { kind: 'warn', text: CARD_STORE_WRITE_OWNER_TEXT };
    case 'sent': {
      const status = report.status;
      if (typeof status === 'number' && Number.isInteger(status) && status >= 100 && status <= 599) {
        return { kind: 'warn', text: cardStoreWriteStatusText(status) };
      }
      return { kind: 'warn', text: CARD_STORE_WRITE_NO_REPLY_TEXT };
    }
    case 'response':
    case 'saved':
      return { kind: 'warn', text: CARD_STORE_WRITE_NO_REPLY_TEXT };
    case 'start':
    case 'sign':
    case 'empty':
      return { kind: 'warn', text: CARD_STORE_WRITE_NOT_SENT_TEXT };
  }
}
