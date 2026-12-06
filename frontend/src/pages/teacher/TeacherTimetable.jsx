import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import Header from '../../Components/common/Header';
import Footer from '../../Components/common/Footer';
import TimetableGrid from '../../Components/TimetableGrid';
import { API_URL } from '../../utils/api';
import { exportTimetablePdf } from '../../utils/timetableTools';
import { Calendar, Download, HomeIcon } from 'lucide-react';

// Espace personnel : chaque professeur voit SON emploi du temps, lu en base d'après son compte connecté
const TeacherTimetable = () => {
  const { user } = useAuth();
  const [timetableData, setTimetableData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setIsLoading(true);
    axios.get(`${API_URL}/api/professeur/emploi`)
      .then(res => { setTimetableData(res.data || []); setError(''); })
      .catch(err => {
        console.error("Erreur lors du chargement de l'emploi du temps :", err);
        setTimetableData([]);
        setError("Impossible de charger votre emploi du temps. Reconnectez-vous puis réessayez.");
      })
      .finally(() => setIsLoading(false));
  }, [user]);

  const generatePDF = () => {
    if (timetableData.length === 0) return;
    const name = user?.name || 'Professeur';
    exportTimetablePdf({
      title: `Emploi du temps - ${name}`,
      entries: timetableData,
      cellLines: (e) => [e.subject, e.className, e.roomName],
      fileName: `emploi-du-temps-${name.replace(/\s+/g, '-')}.pdf`
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1 pt-20 pb-12 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="mb-8 flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Link to="/teacher" className="inline-flex items-center text-sm text-lime-600 hover:text-lime-700">
                <HomeIcon className="h-4 w-4 mr-1" />
                Tableau de bord
              </Link>
              <span className="text-gray-500">/</span>
              <span className="text-gray-800">Mon emploi du temps</span>
            </div>

            <button
              onClick={generatePDF}
              disabled={timetableData.length === 0}
              className="flex items-center px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-md hover:bg-green-700 disabled:bg-green-300 disabled:cursor-not-allowed"
            >
              <Download className="h-4 w-4 mr-2" />
              Exporter en PDF
            </button>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="bg-white rounded-lg shadow-md p-6"
          >
            <h1 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
              <Calendar className="h-6 w-6 mr-2 text-lime-600" />
              Mon emploi du temps
            </h1>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border-l-4 border-red-500 text-red-700 text-sm">{error}</div>
            )}

            {isLoading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-600"></div>
              </div>
            ) : timetableData.length > 0 ? (
              <TimetableGrid
                entries={timetableData}
                renderCell={(entry) => (
                  <div>
                    <p className="font-medium text-gray-800">{entry.subject}</p>
                    <p className="text-gray-600">{entry.className}</p>
                    <p className="text-gray-500">{entry.roomName}</p>
                  </div>
                )}
              />
            ) : !error && (
              <div className="text-center py-8">
                <Calendar className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-600">Aucun cours n'est programmé pour le moment.</p>
              </div>
            )}
          </motion.div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default TeacherTimetable;
