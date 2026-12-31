import { locale } from '../../webclient/src/labels.ts'
import { tr } from './staff-text.ts'

// Placeholder from Penpot. These numbers are made up: agents planned out of four, Monday to Sunday.
const shifts = [
  [tr('Early morning'), [2, 2, 1, 2, 1, 0, 1]],
  [tr('Morning'), [3, 3, 2, 4, 3, 1, 1]],
  [tr('Afternoon'), [1, 4, 2, 4, 2, 3, 2]],
  [tr('Evening'), [1, 3, 3, 2, 3, 4, 2]],
  [tr('Late evening'), [0, 1, 2, 1, 2, 3, 1]],
] as const

// 1 January 2024 was a Monday.
const days = [1, 2, 3, 4, 5, 6, 7].map(day => (['long', 'narrow'] as const).map(weekday => {
  const name = new Intl.DateTimeFormat(locale, { weekday, timeZone: 'UTC' }).format(Date.UTC(2024, 0, day))
  return name[0].toUpperCase() + name.slice(1)
}))

export default function PredictiveStaffing() {
  return <>
    <div className="manage-title">
      <h1>{tr('Predictive Staffing')} <small>{tr('Sample data')}</small></h1>
      <div className="coverage-legend">{tr('Less coverage')}
        <span aria-hidden="true">{[0, 1, 2, 3, 4].map(level => <i key={level} data-coverage={level} />)}</span>
        {tr('More coverage')}</div>
    </div>
    <div className="coverage"><table aria-label={tr('Predictive Staffing')}>
      <thead><tr><th scope="col">{tr('Shift')}</th>
        {days.map(([day, short]) => <th scope="col" key={day} aria-label={day}><span>{day}</span><abbr aria-hidden="true">{short}</abbr></th>)}</tr></thead>
      <tbody>{shifts.map(([shift, levels]) => <tr key={shift}><th scope="row">{shift}</th>
        {levels.map((level, day) => <td key={days[day][0]}><i data-coverage={level} role="img" aria-label={`${level} / 4`} /></td>)}</tr>)}</tbody>
    </table></div>
  </>
}
