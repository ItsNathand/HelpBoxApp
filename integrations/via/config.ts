import type { AppConfig, AppUrls } from '../../client/src/schema.ts'

export const roomPrefix = 'helpbox-via-'

export const branding = {
  roomPrefix,
  logo: { src: '/assets/via-logo.svg', alt: 'VIA Rail Canada' },
} satisfies Pick<AppConfig, 'roomPrefix' | 'logo'>

export const urls: AppUrls = {
  client: 'https://via.helpbox.live',
  staff: 'https://staff-via.helpbox.live',
}
