import {
  CARD_SETTLEMENT_CURRENCIES,
  CARD_SETTLEMENT_ORACLE_TTL_MS,
  EURO_LEGAL_TENDER_COUNTRY_CODES,
  canSubmitCardSettlementCurrency,
  cardSettlementMinorDigits,
  cardSettlementCurrencyDraftValue,
  cardSettlementCurrencyFromDraft,
  cardSettlementTopupCap,
  cardSettlementTopupCapFromE18,
  normalizeCardSettlementAmountInput,
  readCardSettlementOracleRate,
  readCardSettlementOracleRateE18,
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
    expect(cardSettlementTopupCap('USD', null)).toBe(100_000)
    expect(cardSettlementTopupCap('CAD', 0.8)).toBe(125_000)
    expect(cardSettlementTopupCap('EUR', null)).toBeNull()
    expect(cardSettlementTopupCap('EUR', 0)).toBeNull()
  })

  it.each([
    ['JPY', 6205674675779356n, 16114283],
    ['TWD', 30243982135605609n, 3306442],
    ['CAD', 697663385788317769n, 143335.59],
    ['EUR', 1085128558200732396n, 92154.97],
  ])('floors exact E18 %s cap conversion', (currency, rateE18, expected) => {
    expect(cardSettlementTopupCapFromE18(currency, rateE18)).toBe(expected)
  })

  it('proves the CAD cap stays below the exact 100,000 USDC boundary', () => {
    expect(14333559n * 697663385788317769n).toBeLessThanOrEqual(100_000n * 10n ** 20n)
    expect(14333560n * 697663385788317769n).toBeGreaterThan(100_000n * 10n ** 20n)
    expect(cardSettlementTopupCapFromE18('USDC', null)).toBe(100_000)
    expect(cardSettlementTopupCapFromE18('USD', null)).toBe(100_000)
    expect(cardSettlementTopupCapFromE18('CAD', 0n)).toBeNull()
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

  it('keeps USD and USDC submittable regardless of timestamps and blocks stale CAD', () => {
    const now = 1_000_000
    expect(canSubmitCardSettlementCurrency('USD', now - CARD_SETTLEMENT_ORACLE_TTL_MS - 1, now)).toBe(true)
    expect(canSubmitCardSettlementCurrency('USD', now + 1, now)).toBe(true)
    expect(canSubmitCardSettlementCurrency('USD', undefined, now)).toBe(true)
    expect(canSubmitCardSettlementCurrency('USDC', undefined, now)).toBe(true)
    expect(canSubmitCardSettlementCurrency('CAD', now - CARD_SETTLEMENT_ORACLE_TTL_MS - 1, now)).toBe(false)
  })

  it('blocks CAD when oracle timestamp is ahead of now (clock rollback)', () => {
    const now = 1_000_000
    expect(canSubmitCardSettlementCurrency('CAD', now + 1, now)).toBe(false)
  })

  it('allows CAD within TTL-1 boundary', () => {
    const now = 1_000_000
    expect(canSubmitCardSettlementCurrency('CAD', now - CARD_SETTLEMENT_ORACLE_TTL_MS + 1, now)).toBe(true)
  })

  it('allows CAD at exact TTL boundary', () => {
    const now = 1_000_000
    expect(canSubmitCardSettlementCurrency('CAD', now - CARD_SETTLEMENT_ORACLE_TTL_MS, now)).toBe(true)
  })

  it('blocks CAD beyond TTL boundary', () => {
    const now = 1_000_000
    expect(canSubmitCardSettlementCurrency('CAD', now - CARD_SETTLEMENT_ORACLE_TTL_MS - 1, now)).toBe(false)
  })

  it('reads USD as 1:1 without Oracle access and blocks stale CAD after ten minutes', async () => {
    jest.useFakeTimers().setSystemTime(2_000_000)
    const readRate = jest.fn(async () => 0.7)
    try {
      const usdRate = await readCardSettlementOracleRate('USD', readRate)
      expect(usdRate).toBe(1)
      expect(readRate).toHaveBeenCalledTimes(0)
      expect(canSubmitCardSettlementCurrency('USD', undefined)).toBe(true)
      jest.advanceTimersByTime(CARD_SETTLEMENT_ORACLE_TTL_MS + 1)
      expect(canSubmitCardSettlementCurrency('USD', 2_000_000)).toBe(true)
      expect(canSubmitCardSettlementCurrency('CAD', 2_000_000)).toBe(false)
      expect(canSubmitCardSettlementCurrency('USDC', undefined)).toBe(true)
      expect(await readCardSettlementOracleRate('USDC', readRate)).toBe(1)
      expect(readRate).toHaveBeenCalledTimes(0)
    } finally {
      jest.useRealTimers()
    }
  })

  it('reads exact E18 values, rejects zero or failed reads, and is immediately fresh after success', async () => {
    jest.useFakeTimers().setSystemTime(2_500_000)
    try {
      const readRate = jest.fn(async () => 697663385788317769n)
      const rateE18 = await readCardSettlementOracleRateE18('CAD', readRate)
      const fetchedAt = Date.now()
      expect(rateE18).toBe(697663385788317769n)
      expect(readRate).toHaveBeenCalledWith(0)
      expect(canSubmitCardSettlementCurrency('CAD', fetchedAt, Math.max(fetchedAt, Date.now()))).toBe(true)
      expect(await readCardSettlementOracleRateE18('USD', readRate)).toBe(10n ** 18n)
      expect(readRate).toHaveBeenCalledTimes(1)
      expect(await readCardSettlementOracleRateE18('USDC', readRate)).toBe(10n ** 18n)
      expect(readRate).toHaveBeenCalledTimes(1)
      expect(await readCardSettlementOracleRateE18('CAD', async () => 0n)).toBeNull()
      expect(await readCardSettlementOracleRateE18('CAD', async () => { throw new Error('read failed') })).toBeNull()
    } finally {
      jest.useRealTimers()
    }
  })
})
