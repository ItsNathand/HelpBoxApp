import type { AppConfig, AppUrls } from '../../webclient/src/schema.ts'

export const roomPrefix = 'helpbox-demo-'

const branding = { roomPrefix, brand: 'Demo', showBrandName: true }

export const clientConfig = {
  ...branding,
  requestMediaOnEntry: true,
  assistanceUrl: {
    en: 'https://www.sncf-connect.com/en-en/help/contact',
    fr: 'https://www.sncf-connect.com/aide/aide-en-ligne',
  },
  waitingAds: [
    {
      src: '/assets/ads/coastal-break.svg',
      alt: {
        en: 'Sample ad showing a sunny coast and the message Find your horizon.',
        fr: 'Annonce de démonstration avec une côte ensoleillée et le message « Trouvez votre horizon ».',
        pl: 'Przykładowa reklama ze słonecznym wybrzeżem i hasłem „Znajdź swój horyzont”.',
      },
    },
    {
      src: '/assets/ads/green-trails.svg',
      alt: {
        en: 'Sample ad showing a forest trail and the message Take the long way.',
        fr: 'Annonce de démonstration avec un sentier en forêt et le message « Prenez le chemin le plus long ».',
        pl: 'Przykładowa reklama ze szlakiem leśnym i hasłem „Wybierz dłuższą drogę”.',
      },
    },
    {
      src: '/assets/ads/city-stories.svg',
      alt: {
        en: 'Sample ad showing a colorful city skyline at sunset.',
        fr: 'Annonce de démonstration montrant une ville colorée au coucher du soleil.',
        pl: 'Przykładowa reklama przedstawiająca kolorową panoramę miasta o zachodzie słońca.',
      },
    },
    {
      src: '/assets/ads/slow-morning.svg',
      alt: {
        en: 'Sample ad showing a warm cup and the message Make time for yourself.',
        fr: 'Annonce de démonstration avec une tasse chaude et le message « Prenez du temps pour vous ».',
        pl: 'Przykładowa reklama z ciepłą filiżanką i hasłem „Znajdź czas dla siebie”.',
      },
    },
    {
      src: '/assets/ads/local-flavors.svg',
      alt: {
        en: 'Sample ad showing colorful fruit and the message Good things gather here.',
        fr: 'Annonce de démonstration avec des fruits colorés et le message « Les bonnes choses se retrouvent ici ».',
        pl: 'Przykładowa reklama z kolorowymi owocami i hasłem „Dobre rzeczy spotykają się tutaj”.',
      },
    },
    {
      src: '/assets/ads/night-sky.svg',
      alt: {
        en: 'Sample ad showing a moonlit sky and the message Your evening, reimagined.',
        fr: 'Annonce de démonstration montrant un ciel étoilé et le message « Votre soirée, autrement ».',
        pl: 'Przykładowa reklama przedstawiająca rozgwieżdżone niebo i hasło „Wieczór na nowo”.',
      },
    },
    {
      src: '/assets/ads/fresh-air.svg',
      alt: {
        en: 'Sample ad showing rolling green hills and the message Step outside.',
        fr: 'Annonce de démonstration montrant des collines verdoyantes et le message « Prenez l’air ».',
        pl: 'Przykładowa reklama przedstawiająca zielone wzgórza i hasło „Wyjdź na zewnątrz”.',
      },
    },
    {
      src: '/assets/ads/bright-days.svg',
      alt: {
        en: 'Sample ad showing a bright flower and the message Make today a little brighter.',
        fr: 'Annonce de démonstration avec une fleur lumineuse et le message « Rendez la journée plus belle ».',
        pl: 'Przykładowa reklama z jasnym kwiatem i hasłem „Rozjaśnij dzisiejszy dzień”.',
      },
    },
  ],
  demoPreview: { image: '/assets/demo-agent.png', name: 'Tim Cook' },
  labels: {
    en: { previewWait: 'Estimated wait: 2 min', previewRole: 'Apple CEO', generalAssistanceNote: 'SNCF Connect support' },
    fr: { previewWait: 'Attente estimée : 2 min', previewRole: 'PDG d’Apple', generalAssistanceNote: 'Assistance SNCF Connect' },
    pl: { previewWait: 'Szacowany czas: 2 min', previewRole: 'Prezes Apple', generalAssistanceNote: 'Pomoc SNCF Connect' },
  },
} satisfies Partial<AppConfig>

export const staffConfig = branding

export const urls: AppUrls = {
  client: 'https://demo.helpbox.live',
  staff: 'https://staff.demo.helpbox.live',
}
