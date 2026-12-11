import {
  CARD_SETTLEMENT_CURRENCIES,
  CARD_SETTLEMENT_ORACLE_TTL_MS,
  EURO_LEGAL_TENDER_COUNTRY_CODES,
  canSubmitCardSettlementCurrency,
  cardSettlementMinorDigits,
  cardSettlementTopupCap,
  getDefaultSettlementCurrency,
  cardSettlementAmountHasAllowedPrecision,
  normalizeCardSettlementCurrency,
} from '@/utils/cardSettlementCurrency'

describe('card settlement currency metadata', () => {
  test.each([
    ['CAD', 0], ['USD', 1], ['JPY', 2], ['CNY', 3], ['USDC', 4], ['HKD', 5], ['EUR', 6], ['SGD', 7], ['TWD', 8],
  ])('%s has contract enum index %i', (code, index) => {
    expect(CARD_SETTLEMENT_CURRENCIES.find((currency) => currency.code === code)?.contractIndex).toBe(index)
  })

  it('only accepts the nine enum values and never exposes ETH', () => {
    expect(CARD_SETTLEMENT_CURRENCIES).toHaveLength(9)
    expect(CARD_SETTLEMENT_CURRENCIES.some((currency) => (currency.code as string) === 'ETH')).toBe(false)
    expect(normalizeCardSettlementCurrency(' eth ')).toBeNull()
    expect(normalizeCardSettlementCurrency('cad')).toBe('CAD')
  })
})

describe('country defaults', () => {
  test.each([
    ['CA', 'CAD'], ['US', 'USD'], ['PR', 'USD'], ['GU', 'USD'], ['JP', 'JPY'], ['CN', 'CNY'], ['HK', 'HKD'],
    ['MO', 'HKD'], ['TW', 'TWD'], ['SG', 'SGD'], ['BN', 'SGD'], ['DE', 'EUR'], ['FR', 'EUR'], ['GB', 'USD'],
    ['AU', 'USD'], ['KR', 'USD'], ['IN', 'USD'], ['', 'USD'], ['not-a-country', 'USD'],
  ])('%s defaults to %s', (country, currency) => {
    expect(getDefaultSettlementCurrency(country)).toBe(currency)
  })

  it('uses EUR for every configured legal-tender code, and never selects USDC by country', () => {
    for (const country of EURO_LEGAL_TENDER_COUNTRY_CODES) {
      expect(getDefaultSettlementCurrency(country)).toBe('EUR')
    }
    const countries = ['CA', 'US', 'JP', 'CN', 'HK', 'MO', 'TW', 'SG', 'BN', ...EURO_LEGAL_TENDER_COUNTRY_CODES]
    expect(countries.every((country) => getDefaultSettlementCurrency(country) !== 'USDC')).toBe(true)
  })
})

describe('minor units, top-up cap, and Oracle cache policy', () => {
  it('uses zero decimals only for JPY and TWD', () => {
    expect(cardSettlementMinorDigits('JPY')).toBe(0)
    expect(cardSettlementMinorDigits('TWD')).toBe(0)
    expect(cardSettlementMinorDigits('CAD')).toBe(2)
    expect(cardSettlementMinorDigits('USDC')).toBe(2)
    expect(cardSettlementAmountHasAllowedPrecision('2.50', 'CAD')).toBe(true)
    expect(cardSettlementAmountHasAllowedPrecision('2.5', 'JPY')).toBe(false)
  })

  it('converts the 100,000 USDC cap using the CoNET rate', () => {
    expect(cardSettlementTopupCap('USDC', null)).toBe(100_000)
    expect(cardSettlementTopupCap('CAD', 0.8)).toBe(125_000)
    expect(cardSettlementTopupCap('EUR', null)).toBeNull()
    expect(cardSettlementTopupCap('EUR', 0)).toBeNull()
  })

  it('keeps a fresh rate for ten minutes, blocks stale USD, and allows stale USDC', () => {
    const now = 1_000_000
    expect(canSubmitCardSettlementCurrency('USD', now - CARD_SETTLEMENT_ORACLE_TTL_MS + 1, now)).toBe(true)
    expect(canSubmitCardSettlementCurrency('USD', now - CARD_SETTLEMENT_ORACLE_TTL_MS - 1, now)).toBe(false)
    expect(canSubmitCardSettlementCurrency('USDC', undefined, now)).toBe(true)
  })
})
