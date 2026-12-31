import { locale } from './labels.ts'

const copy = {
  en: {
    accessibility: 'Accessibility', textSize: 'Text size', small: 'Small', medium: 'Medium', large: 'Large', on: 'On', off: 'Off',
    captions: ['Captions', 'Show speech as text'], contrast: ['High contrast', 'Make text stand out'],
    readAloud: ['Read aloud', 'Hear text spoken'], lessMotion: ['Less motion', 'Reduce animations'],
  },
  fr: {
    accessibility: 'Accessibilité', textSize: 'Taille du texte', small: 'Petite', medium: 'Moyenne', large: 'Grande', on: 'Oui', off: 'Non',
    captions: ['Sous-titres', 'Afficher les paroles'], contrast: ['Contraste élevé', 'Faire ressortir le texte'],
    readAloud: ['Lecture vocale', 'Écouter le texte'], lessMotion: ['Moins d’animations', 'Réduire les mouvements'],
  },
  es: {
    accessibility: 'Accesibilidad', textSize: 'Tamaño del texto', small: 'Pequeño', medium: 'Mediano', large: 'Grande', on: 'Sí', off: 'No',
    captions: ['Subtítulos', 'Mostrar la voz como texto'], contrast: ['Alto contraste', 'Resaltar el texto'],
    readAloud: ['Leer en voz alta', 'Escuchar el texto'], lessMotion: ['Menos movimiento', 'Reducir animaciones'],
  },
  de: {
    accessibility: 'Barrierefreiheit', textSize: 'Textgröße', small: 'Klein', medium: 'Mittel', large: 'Groß', on: 'An', off: 'Aus',
    captions: ['Untertitel', 'Sprache als Text zeigen'], contrast: ['Hoher Kontrast', 'Text hervorheben'],
    readAloud: ['Vorlesen', 'Text anhören'], lessMotion: ['Weniger Bewegung', 'Animationen reduzieren'],
  },
  pl: {
    accessibility: 'Dostępność', textSize: 'Rozmiar tekstu', small: 'Mały', medium: 'Średni', large: 'Duży', on: 'Wł.', off: 'Wył.',
    captions: ['Napisy', 'Pokaż mowę jako tekst'], contrast: ['Wysoki kontrast', 'Wyróżnij tekst'],
    readAloud: ['Czytaj na głos', 'Odsłuchaj tekst'], lessMotion: ['Mniej ruchu', 'Ogranicz animacje'],
  },
}

export const refined = copy[locale]
