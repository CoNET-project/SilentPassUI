import {
  CARD_SETTLEMENT_CURRENCIES,
  CARD_SETTLEMENT_ORACLE_TTL_MS,
  EURO_LEGAL_TENDER_COUNTRY_CODES,
  canSubmitCardSettlementCurrency,
  cardSettlementMinorDigits,
  cardSettlementCurrencyDraftValue,
  cardSettlementCurrencyFromDraft,
  cardSettlementTopupCap,
  normalizeCardSettlementAmountInput,
  readCardSettlementOracleRate,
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
    expect(CARD_SETTLEMENT_CURRENCIES.map(({ code }) => code)).toEqual(['CAD', 'USD', 'JPY', 'CNY', 'USDC', 'HKD', 'EUR', 'SGD', 'TWD'])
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
    ['AS', 'USD'], ['MP', 'USD'], ['UM', 'USD'], ['VI', 'USD'], [null, 'USD'], [undefined, 'USD'],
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

  it.each([
    ['JPY', 0.006205674675779356, 16114283],
    ['TWD', 0.030243982135605609, 3306442],
    ['CAD', 0.697663385788317769, 143335.6],
    ['EUR', 1.085128558200732396, 92154.97],
  ])('floors non-even %s cap conversion', (currency, rate, expected) => {
    expect(cardSettlementTopupCap(currency, rate)).toBe(expected)
  })

  it.each(CARD_SETTLEMENT_CURRENCIES.map(({ code }) => [code, code === 'JPY' || code === 'TWD' ? '12' : '12.34']))(
    'normalizes %s input at its supported precision', (currency, valid) => {
      expect(normalizeCardSettlementAmountInput(valid, currency)).toBe(valid)
      expect(normalizeCardSettlementAmountInput(currency === 'JPY' || currency === 'TWD' ? '12.3' : '12.345', currency)).toBeNull()
    },
  )

  it('persists a currency only after a legal manual selection', () => {
    expect(cardSettlementCurrencyDraftValue('USD', false)).toBeUndefined()
    expect(cardSettlementCurrencyDraftValue('EUR', true)).toBe('EUR')
    expect(cardSettlementCurrencyFromDraft('jpy')).toBe('JPY')
    expect(cardSettlementCurrencyFromDraft('ETH')).toBeNull()
  })

  it('keeps a fresh rate for ten minutes, blocks stale USD, and allows stale USDC', () => {
    const now = 1_000_000
    expect(canSubmitCardSettlementCurrency('USD', now - CARD_SETTLEMENT_ORACLE_TTL_MS + 1, now)).toBe(true)
    expect(canSubmitCardSettlementCurrency('USD', now - CARD_SETTLEMENT_ORACLE_TTL_MS - 1, now)).toBe(false)
    expect(canSubmitCardSettlementCurrency('USDC', undefined, now)).toBe(true)
  })

  it('requires an Oracle read for USD and blocks stale non-USDC rates after ten minutes', async () => {
    jest.useFakeTimers().setSystemTime(2_000_000)
    const readRate = jest.fn(async (enumIndex: number) => enumIndex === 1 ? 1.01 : 0.7)
    try {
      const usdRate = await readCardSettlementOracleRate('USD', readRate)
      expect(usdRate).toBe(1.01)
      expect(readRate).toHaveBeenCalledTimes(1)
      expect(readRate).toHaveBeenCalledWith(1)
      const usdFetchedAt = Date.now()
      expect(canSubmitCardSettlementCurrency('USD', usdFetchedAt)).toBe(true)
      jest.advanceTimersByTime(CARD_SETTLEMENT_ORACLE_TTL_MS + 1)
      expect(canSubmitCardSettlementCurrency('USD', usdFetchedAt)).toBe(false)
      expect(canSubmitCardSettlementCurrency('CAD', usdFetchedAt)).toBe(false)
      expect(canSubmitCardSettlementCurrency('USDC', undefined)).toBe(true)
      expect(await readCardSettlementOracleRate('USDC', readRate)).toBe(1)
      expect(readRate).toHaveBeenCalledTimes(1)
    } finally {
      jest.useRealTimers()
    }
  })
})
