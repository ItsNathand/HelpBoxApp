import type { AppConfig, AppUrls } from '../../shared/frontend/schema.ts'

export const roomPrefix = 'helpbox-test-'

export const branding = {
  brand: 'HelpBox',
  roomPrefix,
  logo: { src: '/assets/sncf-logo.svg', alt: 'SNCF' },
} satisfies Pick<AppConfig, 'brand' | 'roomPrefix' | 'logo'>

export const urls: AppUrls = {
  client: 'https://sncf.helpbox.live',
  staff: 'https://staff.sncf.helpbox.live',
}
