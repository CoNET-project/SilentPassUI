import { cardConfiguratorDraftStorageKey, loadCardConfiguratorDraftForEoa } from '@/utils/cardConfiguratorDraftLocal'

const eoa = '0x0000000000000000000000000000000000000001'

describe('settlement currency draft compatibility', () => {
  beforeEach(() => localStorage.clear())

  it('uses the country default path when an older draft has no currency field', () => {
    localStorage.setItem(cardConfiguratorDraftStorageKey(eoa), JSON.stringify({ version: 1, programName: 'Shop' }))
    expect(loadCardConfiguratorDraftForEoa(eoa)).toMatchObject({ version: 1, programName: 'Shop' })
    expect(loadCardConfiguratorDraftForEoa(eoa)?.settlementCurrency).toBeUndefined()
  })

  it('restores a valid manually selected currency', () => {
    localStorage.setItem(cardConfiguratorDraftStorageKey(eoa), JSON.stringify({ version: 1, settlementCurrency: ' hkd ' }))
    expect(loadCardConfiguratorDraftForEoa(eoa)?.settlementCurrency).toBe('HKD')
  })

  it.each(['ETH', 9, 'GBP'])('discards unsupported draft currency %s', (settlementCurrency) => {
    localStorage.setItem(cardConfiguratorDraftStorageKey(eoa), JSON.stringify({ version: 1, settlementCurrency }))
    expect(loadCardConfiguratorDraftForEoa(eoa)?.settlementCurrency).toBeUndefined()
  })
})
