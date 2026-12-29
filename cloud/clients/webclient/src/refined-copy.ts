import { locale } from './labels.ts'

type Step = [before: string, strong: string, after: string]

const copy = {
  en: {
    callEnded: 'Call ended', preparing: 'Preparing you a recap', recap: 'Here’s your recap', subject: 'Finding your gate',
    steps: [['Head towards ', 'hall D', '.'], ['Then turn left on ', 'gallery A', '.'], ['Your gate is on the ', 'right', '.']] as Step[],
    chat: 'Keep touch in chat', callBack: 'Call back', wait: 'Estimated wait: {n} min', newCall: 'Start a new call to get help.',
    terms: 'Terms &\nconditions', about: 'HelpBox connects you with an agent by video from your phone or a kiosk anywhere, anytime.',
    accessibility: 'Accessibility', textSize: 'Text size', small: 'Small', medium: 'Medium', large: 'Large', on: 'On', off: 'Off',
    captions: ['Captions', 'Show speech as text'], contrast: ['High contrast', 'Make text stand out'],
    readAloud: ['Read aloud', 'Hear text spoken'], lessMotion: ['Less motion', 'Reduce animations'],
  },
  fr: {
    callEnded: 'Appel terminé', preparing: 'Préparation de votre récapitulatif', recap: 'Votre récapitulatif', subject: 'Trouver votre porte',
    steps: [['Dirigez-vous vers le ', 'hall D', '.'], ['Puis tournez à gauche dans la ', 'galerie A', '.'], ['Votre porte est sur la ', 'droite', '.']] as Step[],
    chat: 'Rester en contact par chat', callBack: 'Rappeler', wait: 'Attente estimée : {n} min', newCall: 'Lancez un nouvel appel pour obtenir de l’aide.',
    terms: '', about: 'HelpBox vous met en relation avec un conseiller en vidéo depuis votre téléphone ou une borne, partout et à tout moment.',
    accessibility: 'Accessibilité', textSize: 'Taille du texte', small: 'Petite', medium: 'Moyenne', large: 'Grande', on: 'Oui', off: 'Non',
    captions: ['Sous-titres', 'Afficher les paroles'], contrast: ['Contraste élevé', 'Faire ressortir le texte'],
    readAloud: ['Lecture vocale', 'Écouter le texte'], lessMotion: ['Moins d’animations', 'Réduire les mouvements'],
  },
  es: {
    callEnded: 'Llamada finalizada', preparing: 'Preparando su resumen', recap: 'Su resumen', subject: 'Encontrar su puerta',
    steps: [['Diríjase al ', 'vestíbulo D', '.'], ['Después gire a la izquierda en la ', 'galería A', '.'], ['Su puerta está a la ', 'derecha', '.']] as Step[],
    chat: 'Seguir en contacto por chat', callBack: 'Volver a llamar', wait: 'Espera estimada: {n} min', newCall: 'Inicie una llamada nueva para obtener ayuda.',
    terms: '', about: 'HelpBox le conecta por vídeo con un agente desde su teléfono o un quiosco, en cualquier lugar y momento.',
    accessibility: 'Accesibilidad', textSize: 'Tamaño del texto', small: 'Pequeño', medium: 'Mediano', large: 'Grande', on: 'Sí', off: 'No',
    captions: ['Subtítulos', 'Mostrar la voz como texto'], contrast: ['Alto contraste', 'Resaltar el texto'],
    readAloud: ['Leer en voz alta', 'Escuchar el texto'], lessMotion: ['Menos movimiento', 'Reducir animaciones'],
  },
  de: {
    callEnded: 'Anruf beendet', preparing: 'Ihre Übersicht wird erstellt', recap: 'Ihre Übersicht', subject: 'So finden Sie Ihr Gate',
    steps: [['Gehen Sie Richtung ', 'Halle D', '.'], ['Biegen Sie dann links in ', 'Galerie A', ' ab.'], ['Ihr Gate ist auf der ', 'rechten Seite', '.']] as Step[],
    chat: 'Im Chat in Kontakt bleiben', callBack: 'Zurückrufen', wait: 'Geschätzte Wartezeit: {n} Min.', newCall: 'Starten Sie einen neuen Anruf, um Hilfe zu erhalten.',
    terms: '', about: 'HelpBox verbindet Sie per Video mit einem Berater, über Ihr Telefon oder einen Kiosk, überall und jederzeit.',
    accessibility: 'Barrierefreiheit', textSize: 'Textgröße', small: 'Klein', medium: 'Mittel', large: 'Groß', on: 'An', off: 'Aus',
    captions: ['Untertitel', 'Sprache als Text zeigen'], contrast: ['Hoher Kontrast', 'Text hervorheben'],
    readAloud: ['Vorlesen', 'Text anhören'], lessMotion: ['Weniger Bewegung', 'Animationen reduzieren'],
  },
  pl: {
    callEnded: 'Rozmowa zakończona', preparing: 'Przygotowujemy podsumowanie', recap: 'Twoje podsumowanie', subject: 'Jak znaleźć bramkę',
    steps: [['Idź w stronę ', 'hali D', '.'], ['Potem skręć w lewo w ', 'galerię A', '.'], ['Twoja bramka jest po ', 'prawej', '.']] as Step[],
    chat: 'Pozostań w kontakcie na czacie', callBack: 'Zadzwoń ponownie', wait: 'Szacowany czas: {n} min', newCall: 'Rozpocznij nową rozmowę, aby uzyskać pomoc.',
    terms: '', about: 'HelpBox łączy Cię wideo z konsultantem przez telefon lub kiosk, w dowolnym miejscu i czasie.',
    accessibility: 'Dostępność', textSize: 'Rozmiar tekstu', small: 'Mały', medium: 'Średni', large: 'Duży', on: 'Wł.', off: 'Wył.',
    captions: ['Napisy', 'Pokaż mowę jako tekst'], contrast: ['Wysoki kontrast', 'Wyróżnij tekst'],
    readAloud: ['Czytaj na głos', 'Odsłuchaj tekst'], lessMotion: ['Mniej ruchu', 'Ogranicz animacje'],
  },
}

export const refined = copy[locale]
