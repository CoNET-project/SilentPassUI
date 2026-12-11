import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { CardSettlementCurrencyField } from '@/pages/Vouchers/example/CardSettlementCurrencyField'

const props = {
  value: 'CAD' as const,
  existingCard: false,
  oracleAvailable: true,
  oracleLoading: false,
  label: 'Settlement currency',
  lockedHint: 'Cannot change after card issuance.',
  defaultHint: 'Suggested from country.',
  oracleUnavailableHint: 'Oracle unavailable.',
  oracleLoadingHint: 'Loading Oracle.',
  retryLabel: 'Retry',
  onChange: jest.fn(),
  onRetry: jest.fn(),
}

it('offers the nine currencies for a new card and reports the selection', () => {
  const onChange = jest.fn()
  render(<CardSettlementCurrencyField {...props} onChange={onChange} />)
  const select = screen.getByTestId('card-settlement-currency-select') as HTMLSelectElement
  expect(select.options).toHaveLength(9)
  expect(Array.from(select.options).map((option) => option.value)).toEqual([
    'CAD', 'USD', 'JPY', 'CNY', 'USDC', 'HKD', 'EUR', 'SGD', 'TWD',
  ])
  expect(Array.from(select.options).some((option) => option.value === 'ETH')).toBe(false)
  fireEvent.change(select, { target: { value: 'JPY' } })
  expect(onChange).toHaveBeenCalledWith('JPY')
})

it('locks the actual currency for an existing card and renders no dropdown', () => {
  render(<CardSettlementCurrencyField {...props} value="EUR" existingCard />)
  expect(screen.getByTestId('card-settlement-currency-locked')).toHaveTextContent('EUR')
  expect(screen.queryByTestId('card-settlement-currency-select')).not.toBeInTheDocument()
  expect(screen.getByText('Cannot change after card issuance.')).toBeInTheDocument()
})

it('shows a retry action when an Oracle rate is unavailable', () => {
  const onRetry = jest.fn()
  render(<CardSettlementCurrencyField {...props} oracleAvailable={false} oracleLoading={false} onRetry={onRetry} />)
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
  expect(onRetry).toHaveBeenCalledTimes(1)
})

it('shows a retry action for an existing card when its Oracle rate expires', () => {
  const onRetry = jest.fn()
  render(
    <CardSettlementCurrencyField
      {...props}
      value="USD"
      existingCard
      oracleAvailable={false}
      oracleLoading={false}
      onRetry={onRetry}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
  expect(onRetry).toHaveBeenCalledTimes(1)
})
