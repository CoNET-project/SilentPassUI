import React, { act, useState } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
	OnboardingBusinessDiscoveryForm,
	isOnboardingBusinessNameLengthValid,
	ONBOARDING_BUSINESS_NAME_MAX_LENGTH,
	shouldCollapseOnboardingDetailsOnStoreNameChange,
	type OnboardingBusinessDiscoveryFormProps,
	type OrgTypeSelect,
} from './OnboardingBusinessDiscoveryForm'
import { getCurrentBeamioUiLocale, setBeamioUiLocale } from '@/locale/i18n'
import * as onboardingBusinessLookup from '@/utils/onboardingBusinessLookup'
import type { OnboardingBusinessLookupCandidate } from '@/utils/onboardingBusinessLookup'
import type { VerraBusinessChannelKind } from '@/utils/verraBusinessProfileLocal'

const noop = () => undefined
const noopLegalDoc = () => (e: React.MouseEvent) => {
	e.preventDefault()
}

function makeCandidate(overrides: Partial<OnboardingBusinessLookupCandidate> = {}): OnboardingBusinessLookupCandidate {
	return {
		id: 'cand-1',
		name: 'Main Street Roasters',
		website: 'https://mainstreetroasters.com',
		snippet: 'Specialty coffee roaster in Toronto',
		channelKind: 'physical',
		category: 'food-beverage',
		orgType: 'sme',
		country: 'CA',
		city: 'Toronto',
		province: 'ON',
		publicBio: 'Artisan coffee and pastries',
		street: '123 Main St',
		phone: '',
		email: '',
		postalCode: '',
		...overrides,
	}
}

function buildBaseProps(
	overrides: Partial<OnboardingBusinessDiscoveryFormProps> = {},
): OnboardingBusinessDiscoveryFormProps {
	return {
		storeName: '',
		setStoreName: jest.fn(),
		channelKind: '',
		setChannelKind: jest.fn(),
		category: '',
		setCategory: jest.fn(),
		orgType: '',
		setOrgType: jest.fn(),
		country: '',
		setCountry: jest.fn(),
		city: '',
		setCity: jest.fn(),
		province: '',
		setProvince: jest.fn(),
		termsAccepted: false,
		setTermsAccepted: jest.fn(),
		onOpenLegalDoc: noopLegalDoc,
		onSubmit: jest.fn(),
		...overrides,
	}
}

function ControlledDiscoveryHarness({
	initialStoreName = '',
	initialDetailsVisible = false,
	initialChannelKind = '',
	initialCategory = '',
	initialOrgType = '',
	initialCountry = '',
	initialCity = '',
	initialProvince = '',
	initialTermsAccepted = false,
	onSubmit = jest.fn(),
	primaryCtaLabel,
}: {
	initialStoreName?: string
	initialDetailsVisible?: boolean
	initialChannelKind?: VerraBusinessChannelKind | ''
	initialCategory?: string
	initialOrgType?: OrgTypeSelect
	initialCountry?: string
	initialCity?: string
	initialProvince?: string
	initialTermsAccepted?: boolean
	onSubmit?: () => void
	primaryCtaLabel?: string
}) {
	const [storeName, setStoreName] = useState(initialStoreName)
	const [detailsVisible, setDetailsVisible] = useState(initialDetailsVisible)
	const [lookupSkipName, setLookupSkipName] = useState('')
	const [channelKind, setChannelKind] = useState<VerraBusinessChannelKind | ''>(initialChannelKind)
	const [category, setCategory] = useState(initialCategory)
	const [orgType, setOrgType] = useState<OrgTypeSelect>(initialOrgType)
	const [country, setCountry] = useState(initialCountry)
	const [city, setCity] = useState(initialCity)
	const [province, setProvince] = useState(initialProvince)
	const [termsAccepted, setTermsAccepted] = useState(initialTermsAccepted)

	const collapseDetails = () => {
		setLookupSkipName('')
		setDetailsVisible(false)
		setChannelKind('')
		setCategory('')
		setOrgType('')
		setCountry('')
		setCity('')
		setProvince('')
		setTermsAccepted(false)
	}

	const handleSetStoreName = (v: string) => {
		setLookupSkipName('')
		setStoreName(v)
		if (shouldCollapseOnboardingDetailsOnStoreNameChange(detailsVisible, v)) {
			collapseDetails()
		}
	}

	const handleToggleDetails = () => {
		const next = !detailsVisible
		if (!next) setLookupSkipName('')
		setDetailsVisible(next)
	}

	const handleSelectCandidate = (c: OnboardingBusinessLookupCandidate) => {
		setLookupSkipName(c.name.trim())
		setStoreName(c.name)
		setChannelKind(c.channelKind)
		setCategory(c.category)
		setOrgType(c.orgType)
		setCountry(c.country)
		setCity(c.city)
		setProvince(c.province)
		setDetailsVisible(true)
	}

	return (
		<div>
			<span data-testid="details-visible-state">{String(detailsVisible)}</span>
			<span data-testid="lookup-skip-state">{lookupSkipName}</span>
			<OnboardingBusinessDiscoveryForm
				storeName={storeName}
				setStoreName={handleSetStoreName}
				channelKind={channelKind}
				setChannelKind={(v) => setChannelKind(v)}
				category={category}
				setCategory={setCategory}
				orgType={orgType}
				setOrgType={setOrgType}
				country={country}
				setCountry={setCountry}
				city={city}
				setCity={setCity}
				province={province}
				setProvince={setProvince}
				termsAccepted={termsAccepted}
				setTermsAccepted={setTermsAccepted}
				onOpenLegalDoc={noopLegalDoc}
				onSubmit={onSubmit}
				onSelectLookupCandidate={handleSelectCandidate}
				detailsVisible={detailsVisible}
				onShowDetailsManually={handleToggleDetails}
				lookupSkipValue={lookupSkipName}
				primaryCtaLabel={primaryCtaLabel}
			/>
		</div>
	)
}

describe('OnboardingBusinessDiscoveryForm', () => {
	beforeEach(async () => {
		if (getCurrentBeamioUiLocale() !== 'en') {
			await act(async () => {
				await setBeamioUiLocale('en')
			})
		}
	})

	afterEach(async () => {
		jest.restoreAllMocks()
		if (getCurrentBeamioUiLocale() !== 'en') {
			await act(async () => {
				await setBeamioUiLocale('en')
			})
		}
	})

	test('1. AI mode default rendering shows AI composer and Skip AI button, hides plain Business Name and details', () => {
		render(
			<OnboardingBusinessDiscoveryForm
				{...buildBaseProps({
					detailsVisible: false,
					onSelectLookupCandidate: noop,
					onShowDetailsManually: noop,
				})}
			/>,
		)

		expect(
			screen.getByPlaceholderText('Ask with a website, business name, or attach a menu / flyer / PDF'),
		).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Skip AI assistance and show detailed setup' })).toBeInTheDocument()

		expect(screen.queryByPlaceholderText('e.g., Main Street Roasters')).not.toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Hide detailed setup' })).not.toBeInTheDocument()
		expect(screen.queryByText('Business Category')).not.toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Next: Claim Your @BeamioTag' })).not.toBeInTheDocument()
	})

	test('2. Detailed setup mode hides AI box, renders plain Business Name input with Hide detailed setup directly below it', () => {
		const onShowDetailsManually = jest.fn()
		render(
			<OnboardingBusinessDiscoveryForm
				{...buildBaseProps({
					detailsVisible: true,
					onSelectLookupCandidate: noop,
					onShowDetailsManually,
				})}
			/>,
		)

		expect(
			screen.queryByPlaceholderText('Ask with a website, business name, or attach a menu / flyer / PDF'),
		).not.toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Attach PDF, Word, or image' })).not.toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Send' })).not.toBeInTheDocument()
		expect(screen.queryByRole('group', { name: 'Sample lookups' })).not.toBeInTheDocument()

		const nameInput = screen.getByLabelText('Business Name') as HTMLInputElement
		expect(nameInput).toHaveAttribute('id', 'onb-discovery-name')
		expect(nameInput).toHaveAttribute('type', 'text')

		const hideButton = screen.getByRole('button', { name: 'Hide detailed setup' })
		expect(hideButton).toHaveAttribute('aria-pressed', 'true')
		expect(nameInput.parentElement).toBe(hideButton.parentElement)
		expect(nameInput.nextElementSibling).toBe(hideButton)

		userEvent.click(hideButton)
		expect(onShowDetailsManually).toHaveBeenCalledTimes(1)
	})

	test('3. Pure manual usage without onSelectLookupCandidate renders plain Business Name without mode toggle buttons', () => {
		const { rerender } = render(
			<OnboardingBusinessDiscoveryForm
				{...buildBaseProps({
					detailsVisible: false,
				})}
			/>,
		)

		expect(screen.getByLabelText('Business Name')).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Hide detailed setup' })).not.toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Skip AI assistance and show detailed setup' })).not.toBeInTheDocument()

		rerender(
			<OnboardingBusinessDiscoveryForm
				{...buildBaseProps({
					detailsVisible: true,
					onShowDetailsManually: noop,
				})}
			/>,
		)

		expect(screen.getByLabelText('Business Name')).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Hide detailed setup' })).not.toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Skip AI assistance and show detailed setup' })).not.toBeInTheDocument()
	})

	test('4. Mode toggling preserves storeName across AI mode and detailed setup', () => {
		render(<ControlledDiscoveryHarness />)

		const aiBox = screen.getByPlaceholderText(
			'Ask with a website, business name, or attach a menu / flyer / PDF',
		) as HTMLTextAreaElement
		userEvent.type(aiBox, 'Main Street Roasters')
		expect(aiBox.value).toBe('Main Street Roasters')

		userEvent.click(screen.getByRole('button', { name: 'Skip AI assistance and show detailed setup' }))

		expect(
			screen.queryByPlaceholderText('Ask with a website, business name, or attach a menu / flyer / PDF'),
		).not.toBeInTheDocument()
		const nameInput = screen.getByLabelText('Business Name') as HTMLInputElement
		expect(nameInput.value).toBe('Main Street Roasters')

		userEvent.clear(nameInput)
		userEvent.type(nameInput, 'Main Street Coffee')
		expect(nameInput.value).toBe('Main Street Coffee')

		userEvent.click(screen.getByRole('button', { name: 'Hide detailed setup' }))
		const aiBoxAgain = screen.getByPlaceholderText(
			'Ask with a website, business name, or attach a menu / flyer / PDF',
		) as HTMLTextAreaElement
		expect(aiBoxAgain.value).toBe('Main Street Coffee')

		userEvent.click(screen.getByRole('button', { name: 'Skip AI assistance and show detailed setup' }))
		expect((screen.getByLabelText('Business Name') as HTMLInputElement).value).toBe('Main Street Coffee')
	})

	test('5. AI candidate selection switches to detailed setup with editable plain Business Name and clears skip state when returning to AI mode', async () => {
		const lookupSpy = jest
			.spyOn(onboardingBusinessLookup, 'lookupOnboardingBusinesses')
			.mockResolvedValue({ ok: true, candidates: [makeCandidate()] })

		render(<ControlledDiscoveryHarness />)

		const aiBox = screen.getByPlaceholderText(
			'Ask with a website, business name, or attach a menu / flyer / PDF',
		)
		userEvent.type(aiBox, 'Main Street Roasters')
		await act(async () => {
			userEvent.click(screen.getByRole('button', { name: 'Send' }))
			await Promise.resolve()
		})

		const option = await screen.findByRole('option')
		userEvent.click(option)

		await waitFor(() => {
			expect(
				screen.queryByPlaceholderText('Ask with a website, business name, or attach a menu / flyer / PDF'),
			).not.toBeInTheDocument()
		})

		const nameInput = screen.getByLabelText('Business Name') as HTMLInputElement
		expect(nameInput.value).toBe('Main Street Roasters')
		expect(screen.getByTestId('lookup-skip-state')).toHaveTextContent('Main Street Roasters')

		userEvent.clear(nameInput)
		userEvent.type(nameInput, 'Main Street Bakery')
		expect(nameInput.value).toBe('Main Street Bakery')

		userEvent.click(screen.getByRole('button', { name: 'Hide detailed setup' }))
		expect(screen.getByTestId('lookup-skip-state')).toHaveTextContent('')

		const aiBoxAfterHide = screen.getByPlaceholderText(
			'Ask with a website, business name, or attach a menu / flyer / PDF',
		)
		userEvent.clear(aiBoxAfterHide)
		userEvent.type(aiBoxAfterHide, 'Main Street Roasters')
		await act(async () => {
			userEvent.click(screen.getByRole('button', { name: 'Send' }))
			await Promise.resolve()
		})

		await waitFor(() => {
			expect(lookupSpy).toHaveBeenCalledTimes(2)
		})
	})

	test('6. Clearing Business Name in detailed setup does not collapse form or lose filled fields', () => {
		expect(shouldCollapseOnboardingDetailsOnStoreNameChange(false, '')).toBe(true)
		expect(shouldCollapseOnboardingDetailsOnStoreNameChange(false, '   ')).toBe(true)
		expect(shouldCollapseOnboardingDetailsOnStoreNameChange(true, '')).toBe(false)
		expect(shouldCollapseOnboardingDetailsOnStoreNameChange(true, '   ')).toBe(false)
		expect(shouldCollapseOnboardingDetailsOnStoreNameChange(true, 'Cafe')).toBe(false)

		render(
			<ControlledDiscoveryHarness
				initialStoreName="Main Street Roasters"
				initialDetailsVisible={true}
				initialChannelKind="physical"
				initialCategory="food-beverage"
				initialOrgType="sme"
				initialCountry="CA"
				initialCity="Toronto"
				initialProvince="ON"
				initialTermsAccepted={true}
			/>,
		)

		const nameInput = screen.getByLabelText('Business Name') as HTMLInputElement
		const submitBtn = screen.getByRole('button', { name: 'Next: Claim Your @BeamioTag' })
		expect(submitBtn).toBeEnabled()

		userEvent.clear(nameInput)
		expect(screen.getByTestId('details-visible-state')).toHaveTextContent('true')
		expect(screen.getByRole('button', { name: /Physical Store/ })).toHaveAttribute('aria-pressed', 'true')
		expect(screen.getByRole('button', { name: 'Food & Beverage' })).toHaveAttribute('aria-pressed', 'true')
		expect((screen.getByLabelText('Organization Type') as HTMLSelectElement).value).toBe('sme')
		expect((screen.getByLabelText('Country') as HTMLSelectElement).value).toBe('CA')
		expect((screen.getByLabelText('City') as HTMLInputElement).value).toBe('Toronto')
		expect((screen.getByLabelText('Province') as HTMLSelectElement).value).toBe('ON')
		expect(screen.getByRole('checkbox')).toBeChecked()
		expect(submitBtn).toBeDisabled()

		fireEvent.change(nameInput, { target: { value: '   ' } })
		expect(screen.getByTestId('details-visible-state')).toHaveTextContent('true')
		expect(submitBtn).toBeDisabled()
		expect((screen.getByLabelText('City') as HTMLInputElement).value).toBe('Toronto')
	})

	test('7. canSubmit enforces trimmed length > 2 and allows submission once valid', () => {
		const onSubmit = jest.fn()
		const baseValid: Partial<OnboardingBusinessDiscoveryFormProps> = {
			detailsVisible: true,
			channelKind: 'physical',
			category: 'food-beverage',
			orgType: 'sme',
			country: 'CA',
			city: 'Toronto',
			province: 'ON',
			termsAccepted: true,
			onSubmit,
			onSelectLookupCandidate: noop,
			onShowDetailsManually: noop,
		}

		const { rerender } = render(
			<OnboardingBusinessDiscoveryForm {...buildBaseProps({ ...baseValid, storeName: '' })} />,
		)
		const submitBtn = () => screen.getByRole('button', { name: 'Next: Claim Your @BeamioTag' })

		for (const invalidName of ['', '   ', 'AB', ' A ']) {
			rerender(
				<OnboardingBusinessDiscoveryForm {...buildBaseProps({ ...baseValid, storeName: invalidName })} />,
			)
			expect(submitBtn()).toBeDisabled()
		}

		rerender(<OnboardingBusinessDiscoveryForm {...buildBaseProps({ ...baseValid, storeName: 'ABC' })} />)
		expect(submitBtn()).toBeEnabled()
		userEvent.click(submitBtn())
		expect(onSubmit).toHaveBeenCalledTimes(1)

		rerender(
			<OnboardingBusinessDiscoveryForm
				{...buildBaseProps({ ...baseValid, storeName: '  Main Street  ' })}
			/>,
		)
		expect(submitBtn()).toBeEnabled()
		userEvent.click(submitBtn())
		expect(onSubmit).toHaveBeenCalledTimes(2)
	})

	test('8. Invite flow renders custom primaryCtaLabel Continue when detailsVisible is true', () => {
		const onSubmit = jest.fn()
		render(
			<OnboardingBusinessDiscoveryForm
				{...buildBaseProps({
					detailsVisible: true,
					storeName: 'Main Street Roasters',
					channelKind: 'physical',
					category: 'food-beverage',
					orgType: 'sme',
					country: 'CA',
					city: 'Toronto',
					province: 'ON',
					termsAccepted: true,
					primaryCtaLabel: 'Continue',
					onSubmit,
					onSelectLookupCandidate: noop,
					onShowDetailsManually: noop,
				})}
			/>,
		)

		const continueBtn = screen.getByRole('button', { name: 'Continue' })
		expect(continueBtn).toBeEnabled()
		userEvent.click(continueBtn)
		expect(onSubmit).toHaveBeenCalledTimes(1)
	})

	test('9. Business Name input enforces maxLength=120 and truncates 130-char paste to 120 characters', () => {
		render(<ControlledDiscoveryHarness initialDetailsVisible={true} />)

		const nameInput = screen.getByLabelText('Business Name') as HTMLInputElement
		expect(nameInput).toHaveAttribute('maxLength', String(ONBOARDING_BUSINESS_NAME_MAX_LENGTH))
		expect(ONBOARDING_BUSINESS_NAME_MAX_LENGTH).toBe(120)

		const longText = 'A'.repeat(130)
		userEvent.click(nameInput)
		userEvent.paste(nameInput, longText)
		expect(nameInput.value.length).toBe(120)
		expect(nameInput.value).toBe('A'.repeat(120))
	})

	test('10. Business Name placeholder uses pure business name copy in en and zh-CN locales', async () => {
		render(
			<OnboardingBusinessDiscoveryForm
				{...buildBaseProps({
					detailsVisible: true,
					onSelectLookupCandidate: noop,
					onShowDetailsManually: noop,
				})}
			/>,
		)

		const enInput = screen.getByLabelText('Business Name') as HTMLInputElement
		expect(enInput.placeholder).toBe('e.g., Main Street Roasters')

		await act(async () => {
			await setBeamioUiLocale('zh-CN')
		})

		const zhInput = screen.getByLabelText('商户名称') as HTMLInputElement
		expect(zhInput.placeholder).toBe('例如：Main Street Roasters')
	})

	test('11. Skip-provided 121-character name is blocked with an inline message and becomes valid at 120', () => {
		const onSubmit = jest.fn()
		render(
			<ControlledDiscoveryHarness
				initialStoreName={'A'.repeat(121)}
				initialDetailsVisible={true}
				initialChannelKind="physical"
				initialCategory="food-beverage"
				initialOrgType="sme"
				initialCountry="CA"
				initialCity="Toronto"
				initialProvince="ON"
				initialTermsAccepted={true}
				onSubmit={onSubmit}
			/>,
		)

		const nameInput = screen.getByLabelText('Business Name') as HTMLInputElement
		const submitButton = screen.getByRole('button', { name: 'Next: Claim Your @BeamioTag' })
		expect(nameInput.value).toHaveLength(121)
		expect(screen.getByText('Business name must be 120 characters or fewer.')).toBeInTheDocument()
		expect(submitButton).toBeDisabled()
		userEvent.click(submitButton)
		expect(onSubmit).not.toHaveBeenCalled()

		fireEvent.change(nameInput, { target: { value: 'A'.repeat(120) } })
		expect(screen.queryByText('Business name must be 120 characters or fewer.')).not.toBeInTheDocument()
		expect(submitButton).toBeEnabled()
		userEvent.click(submitButton)
		expect(onSubmit).toHaveBeenCalledTimes(1)
	})

	test('12. 130-character AI candidate is editable and remains blocked until reduced to 120', async () => {
		const longName = 'B'.repeat(130)
		jest.spyOn(onboardingBusinessLookup, 'lookupOnboardingBusinesses').mockResolvedValue({
			ok: true,
			candidates: [makeCandidate({ name: longName })],
		})
		const onSubmit = jest.fn()
		render(<ControlledDiscoveryHarness initialTermsAccepted={true} onSubmit={onSubmit} />)

		const aiBox = screen.getByPlaceholderText(
			'Ask with a website, business name, or attach a menu / flyer / PDF',
		)
		userEvent.type(aiBox, 'long business')
		await act(async () => {
			userEvent.click(screen.getByRole('button', { name: 'Send' }))
			await Promise.resolve()
		})
		userEvent.click(await screen.findByRole('option'))

		const nameInput = await screen.findByLabelText('Business Name') as HTMLInputElement
		const submitButton = screen.getByRole('button', { name: 'Next: Claim Your @BeamioTag' })
		expect(nameInput.value).toBe(longName)
		expect(screen.getByText('Business name must be 120 characters or fewer.')).toBeInTheDocument()
		expect(submitButton).toBeDisabled()
		userEvent.click(submitButton)
		expect(onSubmit).not.toHaveBeenCalled()

		fireEvent.change(nameInput, { target: { value: 'B'.repeat(120) } })
		expect(screen.queryByText('Business name must be 120 characters or fewer.')).not.toBeInTheDocument()
		expect(submitButton).toBeEnabled()
		userEvent.click(submitButton)
		expect(onSubmit).toHaveBeenCalledTimes(1)
	})

	test('13. shared business-name length guard accepts only trimmed lengths 3 through 120', () => {
		expect(isOnboardingBusinessNameLengthValid(' AB ')).toBe(false)
		expect(isOnboardingBusinessNameLengthValid(' ABC ')).toBe(true)
		expect(isOnboardingBusinessNameLengthValid('A'.repeat(120))).toBe(true)
		expect(isOnboardingBusinessNameLengthValid('A'.repeat(121))).toBe(false)
	})
})
