import Icon from '../../shared/src/Icon.tsx'
import { locale, t } from '../../shared/src/labels.ts'
import { withLanguagePrefix } from '../../shared/src/language.ts'
import type { SessionController } from '../../shared/src/use-session.ts'

const line = {
  en: 'HelpBox Airport Line',
  fr: 'HelpBox · Ligne Aéroport',
  pl: 'HelpBox · Linia lotniskowa',
  es: 'HelpBox · Línea Aeropuerto',
  de: 'HelpBox · Flughafenlinie',
}
const stops = {
  en: ['Central', 'Riverside', 'Airport'],
  fr: ['Gare centrale', 'Riverside', 'Aéroport'],
  pl: ['Dworzec Główny', 'Riverside', 'Lotnisko'],
  es: ['Central', 'Riverside', 'Aeropuerto'],
  de: ['Hauptbahnhof', 'Riverside', 'Flughafen'],
}

const topics = [
  {
    icon: 'Ticket',
    en: ['Where can I buy a ticket?', 'Use a blue HelpBox machine at any station. Choose your destination, select a single or return ticket and tap your card to pay. Keep your ticket to open the exit gates.'],
    fr: ['Où puis-je acheter un billet ?', 'Utilisez une borne HelpBox bleue dans n’importe quelle gare. Choisissez votre destination, sélectionnez un aller simple ou un aller-retour et présentez votre carte pour payer. Conservez votre billet pour ouvrir les portillons de sortie.'],
    pl: ['Gdzie kupić bilet?', 'Na każdej stacji znajdziesz niebieski biletomat HelpBox. Wybierz stację docelową i bilet w jedną lub obie strony. Zapłać kartą. Zachowaj bilet do wyjścia przez bramki.'],
    es: ['¿Dónde puedo comprar un billete?', 'Use una máquina HelpBox azul en cualquier estación. Elija el destino, seleccione un billete de ida o de ida y vuelta y acerque la tarjeta para pagar. Conserve el billete para abrir las puertas de salida.'],
    de: ['Wo kann ich ein Ticket kaufen?', 'Nutzen Sie an jedem Bahnhof einen blauen HelpBox-Automaten. Wählen Sie Ihr Ziel, ein Einzel- oder Rückfahrticket und zahlen Sie mit Karte. Behalten Sie das Ticket, um die Ausgangssperren zu öffnen.'],
  },
  {
    icon: 'Train',
    en: ['How do I get to the airport?', 'At Central, take the HelpBox train marked “Airport” from platform 2. It stops at Riverside and reaches the airport in 25 minutes. Trains run every 15 minutes from 05:00 to 23:00.'],
    fr: ['Comment aller à l’aéroport ?', 'À la gare centrale, prenez le train HelpBox « Aéroport » au quai 2. Il s’arrête à Riverside et rejoint l’aéroport en 25 minutes. Les trains circulent toutes les 15 minutes de 5 h à 23 h.'],
    pl: ['Jak dojechać na lotnisko?', 'Na Dworcu Głównym wsiądź na peronie 2 do pociągu HelpBox w kierunku lotniska. Podróż przez Riverside trwa 25 minut. Pociągi kursują co 15 minut od 5:00 do 23:00.'],
    es: ['¿Cómo llego al aeropuerto?', 'En Central, tome el tren HelpBox marcado «Aeropuerto» en el andén 2. Para en Riverside y llega al aeropuerto en 25 minutos. Los trenes circulan cada 15 minutos de 05:00 a 23:00.'],
    de: ['Wie komme ich zum Flughafen?', 'Nehmen Sie am Hauptbahnhof auf Gleis 2 den HelpBox-Zug mit der Anzeige „Flughafen“. Er hält in Riverside und erreicht den Flughafen in 25 Minuten. Die Züge fahren von 05:00 bis 23:00 alle 15 Minuten.'],
  },
  {
    icon: 'Clock',
    en: ['What if my train is cancelled?', 'Your ticket is valid on the next HelpBox train to the same destination. Check the departure board for the new platform. If you decide not to travel, take your unused ticket to the station desk for a refund.'],
    fr: ['Que faire si mon train est annulé ?', 'Votre billet est valable sur le prochain train HelpBox à destination du même lieu. Consultez le tableau des départs pour connaître le nouveau quai. Si vous décidez de ne pas voyager, présentez votre billet non utilisé au guichet de la gare pour obtenir un remboursement.'],
    pl: ['Mój pociąg został odwołany', 'Bilet jest ważny w następnym pociągu HelpBox do tej samej stacji. Sprawdź peron na tablicy odjazdów. Jeśli rezygnujesz z podróży, oddaj niewykorzystany bilet w kasie, aby otrzymać zwrot pieniędzy.'],
    es: ['¿Qué hago si cancelan mi tren?', 'Su billete es válido en el siguiente tren HelpBox al mismo destino. Consulte el nuevo andén en el panel de salidas. Si decide no viajar, lleve el billete no usado al mostrador de la estación para un reembolso.'],
    de: ['Was tun, wenn mein Zug ausfällt?', 'Ihr Ticket gilt im nächsten HelpBox-Zug zum selben Ziel. Prüfen Sie das neue Gleis auf der Abfahrtstafel. Wenn Sie nicht reisen, bringen Sie das ungenutzte Ticket zum Schalter für eine Erstattung.'],
  },
  {
    icon: 'Luggage',
    en: ['Can I bring a suitcase?', 'You can bring two suitcases and one small bag free of charge. Place suitcases in the racks by the doors and keep the aisle and wheelchair spaces clear.'],
    fr: ['Puis-je emporter une valise ?', 'Vous pouvez emporter gratuitement deux valises et un petit sac. Placez les valises dans les porte-bagages près des portes et laissez libres l’allée et les espaces réservés aux fauteuils roulants.'],
    pl: ['Ile bagażu mogę zabrać?', 'Bezpłatnie przewieziesz dwie walizki i małą torbę. Walizki umieść na regałach przy drzwiach. Zostaw wolne przejścia i miejsca dla osób na wózkach.'],
    es: ['¿Puedo llevar una maleta?', 'Puede llevar gratis dos maletas y un bolso pequeño. Coloque las maletas en los portaequipajes junto a las puertas y deje libres el pasillo y los espacios para sillas de ruedas.'],
    de: ['Darf ich einen Koffer mitnehmen?', 'Sie können zwei Koffer und eine kleine Tasche kostenlos mitnehmen. Stellen Sie Koffer in die Ablagen an den Türen und halten Sie Gang und Rollstuhlplätze frei.'],
  },
  {
    icon: 'Accessibility',
    en: ['How do I get boarding assistance?', 'All three stations have lifts to the platforms. For help boarding, call an agent below or meet our team at the blue HelpBox sign by the ticket gates 15 minutes before departure.'],
    fr: ['Comment obtenir de l’aide pour embarquer ?', 'Les trois gares disposent d’ascenseurs pour accéder aux quais. Pour obtenir de l’aide pour embarquer, appelez un conseiller ci-dessous ou retrouvez notre équipe au panneau bleu HelpBox près des portillons 15 minutes avant le départ.'],
    pl: ['Jak uzyskać pomoc przy wsiadaniu?', 'Na wszystkich trzech stacjach na perony można wjechać windą. Zadzwoń do konsultanta lub podejdź do niebieskiego znaku HelpBox przy bramkach 15 minut przed odjazdem.'],
    es: ['¿Cómo obtengo ayuda para embarcar?', 'Las tres estaciones tienen ascensores a los andenes. Para ayuda al embarcar, llame a un agente abajo o reúnase con nuestro equipo junto al letrero azul HelpBox en las puertas 15 minutos antes de la salida.'],
    de: ['Wie bekomme ich Hilfe beim Einsteigen?', 'Alle drei Bahnhöfe haben Aufzüge zu den Bahnsteigen. Für Hilfe beim Einsteigen rufen Sie unten einen Berater an oder treffen Sie unser Team 15 Minuten vor Abfahrt am blauen HelpBox-Schild bei den Ticketschranken.'],
  },
  {
    icon: 'Search',
    en: ['I left something on the train', 'Call an agent below and describe the item. Tell us where you boarded, the direction of travel and the approximate departure time. We keep found items at the Central station desk for 30 days.'],
    fr: ['J’ai oublié quelque chose dans le train', 'Appelez un conseiller ci-dessous et décrivez l’objet. Indiquez-nous où vous êtes monté, la direction du trajet et l’heure approximative de départ. Nous conservons les objets trouvés au guichet de la gare centrale pendant 30 jours.'],
    pl: ['Co zrobić, jeśli coś zginęło w pociągu?', 'Zadzwoń do konsultanta. Opisz przedmiot, podaj stację początkową, kierunek podróży i przybliżoną godzinę odjazdu. Znalezione rzeczy przechowujemy przez 30 dni w punkcie obsługi na Dworcu Głównym.'],
    es: ['He dejado algo en el tren', 'Llame a un agente abajo y describa el objeto. Indique dónde subió, la dirección del viaje y la hora aproximada de salida. Guardamos los objetos encontrados en el mostrador de la estación Central durante 30 días.'],
    de: ['Ich habe etwas im Zug liegen lassen', 'Rufen Sie unten einen Berater an und beschreiben Sie den Gegenstand. Nennen Sie den Einstiegsbahnhof, die Fahrtrichtung und die ungefähre Abfahrtszeit. Fundsachen bewahren wir 30 Tage am Schalter des Hauptbahnhofs auf.'],
  },
] as const

export default function HelpCenter({ controller }: { controller: SessionController }) {
  return <article className="demo-help">
    <a href={withLanguagePrefix('/')} onClick={controller.navigate}><Icon name="Back" />{t.returnHome}</a>
    <h1>{t.generalAssistance}</h1>
    <figure className="help-line">
      <figcaption>{line[locale]}</figcaption>
      <ol>{stops[locale].map(stop => <li key={stop}>{stop}</li>)}</ol>
    </figure>
    <div className="help-topics">
      {topics.map(topic => {
        const [question, answer] = topic[locale]
        return <details key={topic.icon} name="help-topic">
          <summary><Icon name={topic.icon} />{question}</summary>
          <p>{answer}</p>
        </details>
      })}
    </div>
    <form onSubmit={controller.submit}>
      {controller.message && <p role="alert">{controller.message}</p>}
      <button className="call-action home-call-action" disabled={controller.busy}>
        <span className="home-handset" aria-hidden="true" />
        <span className="call-action-title">{t.callAgent}</span>
      </button>
    </form>
  </article>
}
