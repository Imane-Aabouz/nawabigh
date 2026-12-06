import { getDays, getSlots } from '../utils/timetableTools';

// Grille d'emploi du temps : lignes = créneaux, colonnes = jours.
// renderCell(entry) décrit le contenu d'une case occupée.
const TimetableGrid = ({ entries, renderCell }) => {
  const days = getDays(entries);
  const slots = getSlots(entries);

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full border border-gray-200">
        <thead>
          <tr className="bg-gray-100">
            <th className="py-3 px-4 border-b border-gray-200 text-left text-sm font-medium text-gray-700">Horaire</th>
            {days.map(day => (
              <th key={day} className="py-3 px-4 border-b border-gray-200 text-center text-sm font-medium text-gray-700">
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {slots.map((slot, index) => (
            <tr key={`${slot.startTime}-${slot.endTime}`} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
              <td className="py-3 px-4 border-b border-gray-200 text-sm text-gray-700 whitespace-nowrap">
                {slot.startTime} - {slot.endTime}
              </td>
              {days.map(day => {
                const entry = entries.find(
                  e => e.day === day && e.startTime === slot.startTime && e.endTime === slot.endTime
                );
                return (
                  <td key={`${day}-${slot.startTime}`} className="py-3 px-4 border-b border-gray-200 text-center text-sm">
                    {entry ? renderCell(entry) : <span className="text-gray-400">-</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default TimetableGrid;
