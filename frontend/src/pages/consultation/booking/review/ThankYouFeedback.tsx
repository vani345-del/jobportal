import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { 
  ArrowLeft, 
  CheckCircle2, 
  Sparkles, 
  ChevronRight,
  Star,
} from 'lucide-react';
import { getApiUrl } from '../../../../config/api';

interface TopConsultant {
  id: number;
  first_name: string;
  last_name: string;
  avatar: string | null;
  current_position: string | null;
  current_company: string | null;
  rating: number | string | null;
}

/**
 * Thank You Screen Component
 * Displayed after a user submits their review, featuring top consultant recommendations.
 */
const ThankYouFeedback: React.FC = () => {
  const [topConsultants, setTopConsultants] = useState<TopConsultant[]>([]);

  useEffect(() => {
    axios
      .get(getApiUrl('/api/consultations/consultants'), {
        params: { sort: 'Highest Rated', page: 1, limit: 2 },
      })
      .then((res) => {
        const data: TopConsultant[] = Array.isArray(res.data?.data) ? res.data.data.slice(0, 2) : [];
        setTopConsultants(data);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#F9F8F4] font-sans text-slate-800 p-4 md:p-8">
      {/* Header / Navigation */}
      <nav className="max-w-5xl mx-auto mb-12">
        <Link to="/consultation" className="flex items-center text-[#00A859] font-bold hover:opacity-80 transition-opacity">
          <ArrowLeft className="w-5 h-5 mr-2" />
          Go to Consultation Hub
        </Link>
      </nav>

      <main className="max-w-4xl mx-auto flex flex-col items-center">
        {/* Success Icon and Header */}
        <div className="mb-12 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-[#E6F7ED] rounded-full mb-6 shadow-sm">
            <CheckCircle2 className="w-10 h-10 text-[#00A859]" />
          </div>
          <h1 className="text-3xl md:text-4xl font-bold mb-4 text-gray-900 leading-tight">
            Thank You for Your Feedback!
          </h1>
          <p className="text-gray-500 max-w-lg mx-auto text-base leading-relaxed">
            Your review helps our consultants improve and assists other students in finding the right guidance for their career journey.
          </p>
        </div>

        {/* Recommended for You Section */}
        <div className="w-full bg-white rounded-[32px] shadow-sm border border-gray-100 p-8 md:p-10 mb-10">
          <div className="flex items-center gap-3 mb-8">
            <Sparkles className="w-6 h-6 text-[#00A859]" />
            <h2 className="text-xl font-bold text-gray-900">Recommended for You</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {topConsultants.length === 0
              ? Array.from({ length: 2 }).map((_, i) => (
                  <div key={i} className="bg-[#F9F8F4] p-6 rounded-2xl border border-gray-50 animate-pulse h-44" />
                ))
              : topConsultants.map((consultant) => {
                  const name = `${consultant.first_name || ''} ${consultant.last_name || ''}`.trim() || 'Consultant';
                  const role = [consultant.current_position, consultant.current_company]
                    .filter(Boolean)
                    .join(' @ ') || 'Career Consultant';
                  const rating = Number(consultant.rating || 0);
                  const avatarUrl =
                    consultant.avatar ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=E6F7ED&color=00A859`;

                  return (
                    <div
                      key={consultant.id}
                      className="bg-[#F9F8F4] p-6 rounded-2xl border border-gray-50 flex flex-col h-full transition-transform hover:translate-y-[-4px] hover:shadow-md hover:border-gray-100"
                    >
                      <div className="flex items-start gap-4 mb-4">
                        <div className="w-14 h-14 rounded-full overflow-hidden flex-shrink-0 border-2 border-white shadow-sm">
                          <img
                            src={avatarUrl}
                            alt={name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div>
                          <h3 className="font-bold text-gray-900">{name}</h3>
                          <p className="text-xs text-[#00A859] font-semibold leading-snug">{role}</p>
                          {rating > 0 && (
                            <div className="flex items-center gap-1 mt-1">
                              <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                              <span className="text-xs text-gray-500 font-medium">{rating.toFixed(1)}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex-1" />
                      <Link
                        to={`/consultation/consultants/${consultant.id}`}
                        className="flex items-center text-sm font-bold text-[#00A859] hover:text-[#00904C] transition-colors mt-auto group"
                      >
                        View Profile <ChevronRight className="w-4 h-4 ml-0.5 transition-transform group-hover:translate-x-1" />
                      </Link>
                    </div>
                  );
                })}
          </div>
        </div>

        {/* Footer Button */}
        <Link 
          to="/consultation" 
          className="bg-[#172B4D] text-white px-10 py-4 rounded-xl font-bold hover:bg-[#253858] transition-all min-w-[200px] text-center shadow-lg active:scale-[0.98]"
        >
          Return to Hub
        </Link>
      </main>
    </div>
  );
};

export default ThankYouFeedback;
