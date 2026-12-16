import type { AppConfig, AppUrls } from '../../shared/frontend/schema.ts'

export const roomPrefix = 'helpbox-via-'

export const branding = {
  brand: 'HelpBox demo',
  roomPrefix,
  logo: { src: '/assets/via-logo.svg', alt: 'VIA Rail Canada' },
} satisfies Pick<AppConfig, 'brand' | 'roomPrefix' | 'logo'>

export const urls: AppUrls = {
  client: 'https://via.helpbox.live',
  staff: 'https://staff-via.helpbox.live',
}
