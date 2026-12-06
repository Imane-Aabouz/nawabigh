import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import axios from 'axios';
import Header from '../Components/common/Header';
import Footer from '../Components/common/Footer';
import TimetableGrid from '../Components/TimetableGrid';
import { API_URL } from '../utils/api';
import { exportTimetablePdf } from '../utils/timetableTools';
import { Calendar, Download, Search } from 'lucide-react';

// Page publique : l'emploi du temps affiché vient de la base de données (aucune connexion requise)
const TimetablePage = () => {
  const [classes, setClasses] = useState([]);
  const [selectedLevel, setSelectedLevel] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [timetableData, setTimetableData] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Chargement des classes depuis la base
  useEffect(() => {
    axios.get(`${API_URL}/api/public/classes`)
      .then(res => setClasses(res.data || []))
      .catch(() => setError("Impossible de charger la liste des classes. Vérifiez que le serveur est démarré."));
  }, []);

  const levels = useMemo(() => [...new Set(classes.map(c => c.levelId))].filter(Boolean), [classes]);
  const filteredClasses = useMemo(
    () => (selectedLevel ? classes.filter(c => c.levelId === selectedLevel) : []),
    [classes, selectedLevel]
  );
  const selectedClassName = classes.find(c => c.id === selectedClass)?.name || '';

  const loadTimetable = async (classId) => {
    if (!classId) { setTimetableData([]); return; }
    setIsLoading(true);
    setError('');
    try {
      const res = await axios.get(`${API_URL}/api/public/emploi/${classId}`);
      setTimetableData(res.data || []);
    } catch (err) {
      console.error('Erreur de chargement de l\'emploi du temps :', err);
      setTimetableData([]);
      setError("Impossible de charger l'emploi du temps. Réessayez dans un instant.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLevelChange = (e) => {
    setSelectedLevel(e.target.value);
    setSelectedClass('');
    setTimetableData([]);
  };

  const handleClassChange = (e) => {
    setSelectedClass(e.target.value);
    loadTimetable(e.target.value);
  };

  const generatePDF = () => {
    if (!selectedClass || timetableData.length === 0) return;
    exportTimetablePdf({
      title: `Emploi du temps - ${selectedClassName}`,
      entries: timetableData,
      cellLines: (e) => [e.subject, e.teacherName, e.roomName],
      fileName: `emploi-du-temps-${selectedClassName.replace(/\s+/g, '-')}.pdf`
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1 pt-20">
        <section className="py-12 bg-gray-200">
          <div className="container mx-auto px-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5 }}
              className="text-center"
            >
              <h1 className="text-3xl font-bold mb-4">Consultation des Emplois du Temps</h1>
              <p className="text-xl text-gray-500">
                Consultez l'emploi du temps de n'importe quelle classe en quelques clics.
              </p>
            </motion.div>
          </div>
        </section>

        <section className="py-8 bg-white">
          <div className="container mx-auto px-4">
            <div className="max-w-5xl mx-auto bg-white rounded-lg shadow-md p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div>
                  <label htmlFor="level" className="block text-sm font-medium text-gray-700 mb-1">Niveau</label>
                  <select
                    id="level"
                    value={selectedLevel}
                    onChange={handleLevelChange}
                    className="block w-full px-4 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">Sélectionner un niveau</option>
                    {levels.map(level => (
                      <option key={level} value={level}>{level}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="class" className="block text-sm font-medium text-gray-700 mb-1">Classe</label>
                  <select
                    id="class"
                    value={selectedClass}
                    onChange={handleClassChange}
                    disabled={!selectedLevel}
                    className="block w-full px-4 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                  >
                    <option value="">Sélectionner une classe</option>
                    {filteredClasses.map(cls => (
                      <option key={cls.id} value={cls.id}>{cls.name}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    onClick={() => loadTimetable(selectedClass)}
                    disabled={!selectedClass || isLoading}
                    className="w-full px-4 py-2 bg-lime-600 text-white font-medium rounded-md hover:bg-lime-700 focus:outline-none focus:ring-2 focus:ring-lime-500 focus:ring-offset-2 disabled:bg-lime-300 disabled:cursor-not-allowed flex items-center justify-center"
                  >
                    {isLoading ? (
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                    ) : (
                      <Search className="h-5 w-5 mr-2" />
                    )}
                    Consulter
                  </button>
                </div>
              </div>

              {error && (
                <div className="mb-4 p-3 bg-red-50 border-l-4 border-red-500 text-red-700 text-sm">{error}</div>
              )}

              {timetableData.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                >
                  <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-semibold text-gray-800">
                      Emploi du temps - {selectedClassName}
                    </h2>
                    <button
                      onClick={generatePDF}
                      className="flex items-center px-3 py-2 bg-gray-600 text-white text-sm font-medium rounded-md hover:bg-gray-700"
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Exporter en PDF
                    </button>
                  </div>

                  <TimetableGrid
                    entries={timetableData}
                    renderCell={(entry) => (
                      <div>
                        <p className="font-medium text-gray-800">{entry.subject}</p>
                        <p className="text-gray-600">{entry.teacherName}</p>
                        <p className="text-gray-500">{entry.roomName}</p>
                      </div>
                    )}
                  />
                </motion.div>
              )}

              {selectedClass && timetableData.length === 0 && !isLoading && !error && (
                <div className="text-center py-8">
                  <Calendar className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-600">Aucun emploi du temps disponible pour cette classe.</p>
                </div>
              )}

              {!selectedClass && !isLoading && !error && (
                <div className="text-center py-8">
                  <Calendar className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-600">Sélectionnez un niveau et une classe pour afficher l'emploi du temps.</p>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default TimetablePage;
