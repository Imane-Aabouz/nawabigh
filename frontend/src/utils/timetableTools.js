import jsPDF from 'jspdf';

export const WEEK_DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];

// Créneaux habituels : toujours affichés, même vides, pour garder la même grille d'une classe à l'autre
const DEFAULT_SLOTS = [
  { startTime: '08:30', endTime: '10:25' },
  { startTime: '10:35', endTime: '12:30' },
  { startTime: '14:30', endTime: '16:25' },
  { startTime: '16:35', endTime: '18:30' },
];

// Jours affichés : lundi à vendredi (+ samedi seulement si un cours y est programmé)
export const getDays = (entries = []) =>
  entries.some(e => e.day === 'Samedi') ? [...WEEK_DAYS, 'Samedi'] : WEEK_DAYS;

// Créneaux par défaut + ceux qui apparaissent dans les données, triés par heure
export const getSlots = (entries = []) => {
  const map = new Map(DEFAULT_SLOTS.map(s => [`${s.startTime}-${s.endTime}`, s]));
  entries.forEach(e => map.set(`${e.startTime}-${e.endTime}`, { startTime: e.startTime, endTime: e.endTime }));
  return [...map.values()].sort((a, b) => a.startTime.localeCompare(b.startTime));
};

// Les 'n' prochains cours à partir de maintenant (la semaine se répète)
export const getUpcoming = (entries = [], n = 5) => {
  const now = new Date();
  const today = (now.getDay() + 6) % 7; // lundi = 0
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const days = [...WEEK_DAYS, 'Samedi'];
  return entries
    .map(e => {
      const [h, m] = e.startTime.split(':').map(Number);
      let delta = (days.indexOf(e.day) - today) * 1440 + h * 60 + m - minutesNow;
      if (delta < 0) delta += 7 * 1440;
      return { e, delta };
    })
    .sort((a, b) => a.delta - b.delta)
    .slice(0, n)
    .map(x => x.e);
};

// Export PDF (A4 paysage). cellLines(entry) renvoie les lignes à écrire dans une case.
export const exportTimetablePdf = ({ title, entries, cellLines, fileName }) => {
  const doc = new jsPDF({ orientation: 'landscape' });
  const days = getDays(entries);
  const slots = getSlots(entries);
  const left = 10, timeW = 32, rowH = 24;
  const dayW = (297 - 2 * left - timeW) / days.length;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(title, 148.5, 14, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Généré le ${new Date().toLocaleDateString('fr-FR')}`, 148.5, 20, { align: 'center' });

  let y = 26;
  doc.setFillColor(230, 230, 230);
  doc.rect(left, y, timeW + dayW * days.length, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Horaire', left + timeW / 2, y + 6, { align: 'center' });
  days.forEach((d, i) => doc.text(d, left + timeW + dayW * i + dayW / 2, y + 6, { align: 'center' }));
  y += 9;

  slots.forEach((slot, r) => {
    if (r % 2 === 1) {
      doc.setFillColor(245, 245, 245);
      doc.rect(left, y, timeW + dayW * days.length, rowH, 'F');
    }
    doc.setDrawColor(210, 210, 210);
    doc.line(left, y + rowH, left + timeW + dayW * days.length, y + rowH);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`${slot.startTime} - ${slot.endTime}`, left + timeW / 2, y + rowH / 2 + 1, { align: 'center' });

    days.forEach((d, i) => {
      const cx = left + timeW + dayW * i + dayW / 2;
      const entry = entries.find(e => e.day === d && e.startTime === slot.startTime && e.endTime === slot.endTime);
      if (!entry) {
        doc.setTextColor(150, 150, 150);
        doc.text('-', cx, y + rowH / 2 + 1, { align: 'center' });
        doc.setTextColor(0, 0, 0);
        return;
      }
      const lines = cellLines(entry).flatMap((l, idx) =>
        doc.splitTextToSize(l, dayW - 4).map(t => ({ t, bold: idx === 0 })));
      const startY = y + (rowH - lines.length * 4) / 2 + 3;
      lines.slice(0, 5).forEach((l, k) => {
        doc.setFont('helvetica', l.bold ? 'bold' : 'normal');
        doc.text(l.t, cx, startY + k * 4, { align: 'center' });
      });
    });
    y += rowH;
  });

  doc.save(fileName);
};
