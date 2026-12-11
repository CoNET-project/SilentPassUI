import React from 'react'
import {
  CARD_SETTLEMENT_CURRENCIES,
  type CardSettlementCurrency,
} from '@/utils/cardSettlementCurrency'

type Props = {
  value: string
  existingCard: boolean
  oracleAvailable: boolean
  oracleLoading: boolean
  label: string
  lockedHint: string
  defaultHint: string
  oracleUnavailableHint: string
  oracleLoadingHint: string
  retryLabel: string
  onChange: (currency: CardSettlementCurrency) => void
  onRetry: () => void
}

export function CardSettlementCurrencyField({
  value,
  existingCard,
  oracleAvailable,
  oracleLoading,
  label,
  lockedHint,
  defaultHint,
  oracleUnavailableHint,
  oracleLoadingHint,
  retryLabel,
  onChange,
  onRetry,
}: Props) {
  const selected = CARD_SETTLEMENT_CURRENCIES.find((item) => item.code === value)
  return (
    <div className="mt-4 flex flex-col gap-2">
      <label htmlFor="card-issuance-settlement-currency" className="text-sm font-semibold text-[#424655]">
        {label}
      </label>
      {existingCard ? (
        <div
          className="w-full rounded-lg border border-[#c3c6d8]/30 bg-white px-4 py-3 text-[17px] font-semibold leading-[22px] text-[#1a1b1f]"
          aria-label={label}
          data-testid="card-settlement-currency-locked"
        >
          {selected?.label ?? value}
        </div>
      ) : (
        <select
          id="card-issuance-settlement-currency"
          aria-label={label}
          value={value}
          onChange={(event) => {
            const next = CARD_SETTLEMENT_CURRENCIES.find((item) => item.code === event.currentTarget.value)
            if (next) onChange(next.code)
          }}
          className="w-full rounded-lg border border-[#c3c6d8]/50 bg-white px-4 py-3 text-[17px] font-semibold leading-[22px] text-[#1a1b1f]"
          data-testid="card-settlement-currency-select"
        >
          {CARD_SETTLEMENT_CURRENCIES.map((item) => (
            <option key={item.code} value={item.code}>
              {item.label}
            </option>
          ))}
        </select>
      )}
      <p className="text-sm leading-5 text-[#595c5e]">{existingCard ? lockedHint : defaultHint}</p>
      {!existingCard && value !== 'USDC' && (
        <p className="flex items-center gap-2 text-sm leading-5 text-[#595c5e]" role="status">
          {oracleAvailable ? null : oracleLoading ? oracleLoadingHint : oracleUnavailableHint}
          {!oracleAvailable && !oracleLoading && (
            <button type="button" onClick={onRetry} className="font-semibold underline">
              {retryLabel}
            </button>
          )}
        </p>
      )}
    </div>
  )
}
