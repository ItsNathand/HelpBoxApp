export function callTitle(room: string) {
  return (navigator.language.startsWith('fr') ? 'Appel ' : 'Call ') + room.slice(-6).toUpperCase()
}

