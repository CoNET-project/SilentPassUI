import { normalizeOnboardingCountryCode } from '@/pages/Home/onboardingCountries'

/** Currency values and enum indexes shared by the current Beamio card contract. */
export const CARD_SETTLEMENT_CURRENCIES = [
  { code: 'CAD', contractIndex: 0, label: 'CAD — Canadian Dollar', symbol: 'CA$' },
  { code: 'USD', contractIndex: 1, label: 'USD — US Dollar', symbol: 'US$' },
  { code: 'JPY', contractIndex: 2, label: 'JPY — Japanese Yen', symbol: 'JP¥' },
  { code: 'CNY', contractIndex: 3, label: 'CNY — Chinese Yuan', symbol: 'CN¥' },
  { code: 'USDC', contractIndex: 4, label: 'USDC — USD Coin', symbol: 'USDC' },
  { code: 'HKD', contractIndex: 5, label: 'HKD — Hong Kong Dollar', symbol: 'HK$' },
  { code: 'EUR', contractIndex: 6, label: 'EUR — Euro', symbol: '€' },
  { code: 'SGD', contractIndex: 7, label: 'SGD — Singapore Dollar', symbol: 'SG$' },
  { code: 'TWD', contractIndex: 8, label: 'TWD — New Taiwan Dollar', symbol: 'NT$' },
] as const

export type CardSettlementCurrency = (typeof CARD_SETTLEMENT_CURRENCIES)[number]['code']
export const CARD_SETTLEMENT_CURRENCY_CODES: readonly CardSettlementCurrency[] = CARD_SETTLEMENT_CURRENCIES.map(
  ({ code }) => code,
)
export const CARD_SETTLEMENT_ORACLE_TTL_MS = 10 * 60 * 1000

/** Euro area, euro microstates, and territories where EUR is legal tender. */
export const EURO_LEGAL_TENDER_COUNTRY_CODES = [
  'AD', 'AT', 'AX', 'BE', 'BG', 'BL', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GF', 'GP', 'GR', 'HR', 'IE', 'IT',
  'LT', 'LU', 'LV', 'MC', 'ME', 'MF', 'MQ', 'MT', 'NL', 'PM', 'PT', 'RE', 'SI', 'SK', 'SM', 'TF', 'VA', 'XK',
  'YT', 'IC', 'EA', 'CP',
] as const

/** US territories use USD; no extra non-US dollarized country is inferred as USD. */
export const US_DOLLAR_TERRITORY_CODES = ['AS', 'GU', 'MP', 'PR', 'UM', 'VI'] as const

const EURO_COUNTRY_SET: ReadonlySet<string> = new Set(EURO_LEGAL_TENDER_COUNTRY_CODES)
const US_TERRITORY_SET: ReadonlySet<string> = new Set(US_DOLLAR_TERRITORY_CODES)
const CURRENCY_CODE_SET: ReadonlySet<string> = new Set(CARD_SETTLEMENT_CURRENCY_CODES)

export function normalizeCardSettlementCurrency(raw: unknown): CardSettlementCurrency | null {
  if (typeof raw !== 'string') return null
  const code = raw.trim().toUpperCase()
  return CURRENCY_CODE_SET.has(code) ? (code as CardSettlementCurrency) : null
}

export function cardSettlementCurrencyDraftValue(currency: string, touched: boolean): CardSettlementCurrency | undefined {
  return touched ? normalizeCardSettlementCurrency(currency) ?? undefined : undefined
}

export function cardSettlementCurrencyFromDraft(currency: unknown): CardSettlementCurrency | null {
  return normalizeCardSettlementCurrency(currency)
}

function normalizeCardSettlementCurrencyCode(currency: string): CardSettlementCurrency | null {
  return normalizeCardSettlementCurrency(currency)
}

/** Read a settlement rate by contract enum. USDC and USD are the no-Oracle 1:1 exceptions. */
export async function readCardSettlementOracleRate(
  currencyRaw: string,
  readRateByEnum: (contractIndex: number) => Promise<number>,
): Promise<number | null> {
  const currency = normalizeCardSettlementCurrencyCode(currencyRaw)
  if (!currency) return null
  if (currency === 'USDC' || currency === 'USD') return 1
  const item = CARD_SETTLEMENT_CURRENCIES.find((candidate) => candidate.code === currency)
  if (!item) return null
  try {
    const rate = await readRateByEnum(item.contractIndex)
    return Number.isFinite(rate) && rate > 0 ? rate : null
  } catch {
    return null
  }
}

/** Read the exact E18 Oracle integer. USDC and USD are the no-Oracle 1:1 exceptions. */
export async function readCardSettlementOracleRateE18(
  currencyRaw: string,
  readRateE18ByEnum: (contractIndex: number) => Promise<bigint>,
): Promise<bigint | null> {
  const currency = normalizeCardSettlementCurrencyCode(currencyRaw)
  if (!currency) return null
  if (currency === 'USDC' || currency === 'USD') return 10n ** 18n
  const item = CARD_SETTLEMENT_CURRENCIES.find((candidate) => candidate.code === currency)
  if (!item) return null
  try {
    const rateE18 = await readRateE18ByEnum(item.contractIndex)
    return rateE18 > 0n ? rateE18 : null
  } catch {
    return null
  }
}

export function getDefaultSettlementCurrency(countryRaw: string | null | undefined): CardSettlementCurrency {
  const country = normalizeOnboardingCountryCode(typeof countryRaw === 'string' ? countryRaw : '')
  if (country === 'CA') return 'CAD'
  if (country === 'US' || US_TERRITORY_SET.has(country)) return 'USD'
  if (country === 'JP') return 'JPY'
  if (country === 'CN') return 'CNY'
  if (country === 'HK' || country === 'MO') return 'HKD'
  if (country === 'SG' || country === 'BN') return 'SGD'
  if (country === 'TW') return 'TWD'
  if (EURO_COUNTRY_SET.has(country)) return 'EUR'
  return 'USD'
}

export function cardSettlementMinorDigits(currency: string): 0 | 2 {
  const code = normalizeCardSettlementCurrencyCode(currency)
  return code === 'JPY' || code === 'TWD' ? 0 : 2
}

export function cardSettlementAmountHasAllowedPrecision(raw: string, currency: string): boolean {
  if (!normalizeCardSettlementCurrencyCode(currency)) return false
  const digits = cardSettlementMinorDigits(currency)
  const escaped = digits === 0 ? /^\d+$/ : /^\d+(?:\.\d{1,2})?$/
  return escaped.test(raw.trim())
}

export function normalizeCardSettlementAmountInput(raw: string, currency: string): string | null {
  if (!normalizeCardSettlementCurrencyCode(currency)) return null
  const trimmed = raw.replace(/,/g, '').trim()
  if (!trimmed) return ''
  const digits = cardSettlementMinorDigits(currency)
  const pattern = digits === 0 ? /^\d+$/ : /^\d*(?:\.\d{0,2})?$/
  if (!pattern.test(trimmed)) return null
  return trimmed.startsWith('.') ? `0${trimmed}` : trimmed
}

export function formatCardSettlementAmount(amount: number, currency: string): string {
  if (!Number.isFinite(amount)) return ''
  const digits = cardSettlementMinorDigits(currency)
  return amount.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

/** CoNET Oracle rate convention: 1 unit of this currency equals `rate` USDC. */
export function cardSettlementTopupCap(currency: string, oracleUsdcPerUnit: number | null | undefined): number | null {
  const code = normalizeCardSettlementCurrencyCode(currency)
  if (!code) return null
  if (code === 'USDC' || code === 'USD') return 100_000
  if (!Number.isFinite(oracleUsdcPerUnit) || !oracleUsdcPerUnit || oracleUsdcPerUnit <= 0) return null
  const scale = 10 ** cardSettlementMinorDigits(currency)
  return Math.floor((100_000 / oracleUsdcPerUnit) * scale) / scale
}

/** Exact downward-rounded cap from the CoNET Oracle's E18 integer rate. */
export function cardSettlementTopupCapFromE18(currency: string, rateE18: bigint | null | undefined): number | null {
  const code = normalizeCardSettlementCurrencyCode(currency)
  if (!code) return null
  if (code === 'USDC' || code === 'USD') return 100_000
  if (rateE18 == null || rateE18 <= 0n) return null
  const scale = 10n ** BigInt(cardSettlementMinorDigits(code))
  const capMinor = (100_000n * 10n ** 18n * scale) / rateE18
  if (capMinor > BigInt(Number.MAX_SAFE_INTEGER)) return null
  return Number(capMinor) / Number(scale)
}

export function cardSettlementOracleRateNumberFromE18(rateE18: bigint | null | undefined): number | null {
  if (rateE18 == null || rateE18 <= 0n) return null
  const value = Number(rateE18) / 1e18
  return Number.isFinite(value) && value > 0 ? value : null
}

/** P50 乙临时口径，B4-BE 上线后切回 cardSettlementTopupCapFromE18。 */
export function cardSettlementLegacyBackendTopupCap(currency: string, membershipFeeMode: boolean): number | null {
  const code = normalizeCardSettlementCurrencyCode(currency)
  if (!code) return null
  if (membershipFeeMode && code === 'CAD') return 67_567
  return 50_000
}

export function isCardSettlementOracleFresh(
  currency: string,
  fetchedAt: number | null | undefined,
  now = Date.now(),
): boolean {
  const code = normalizeCardSettlementCurrencyCode(currency)
  return code === 'USDC' || code === 'USD' || (
    code != null &&
    typeof fetchedAt === 'number' &&
    Number.isFinite(fetchedAt) &&
    now >= fetchedAt &&
    now - fetchedAt <= CARD_SETTLEMENT_ORACLE_TTL_MS
  )
}

/** On Oracle outage after the cache expires, USDC and USD remain submittable; other currencies are held. */
export function canSubmitCardSettlementCurrency(
  currency: string,
  fetchedAt: number | null | undefined,
  now = Date.now(),
): boolean {
  return isCardSettlementOracleFresh(currency, fetchedAt, now)
}

