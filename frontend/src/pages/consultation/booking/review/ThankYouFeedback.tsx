import React from 'react';
import { Link } from 'react-router-dom';
import { 
  ArrowLeft, 
  CheckCircle2, 
  Sparkles, 
  ChevronRight, 
  Share2, 
  FileText 
} from 'lucide-react';

/**
 * Thank You Screen Component
 * Displayed after a user submits their review, featuring recommendations.
 */
const ThankYouFeedback: React.FC = () => {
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
            Your review helps Marcus improve and assists other mentees in finding the right guidance for their career journey.
          </p>
        </div>

        {/* Recommended for You Section */}
        <div className="w-full bg-white rounded-[32px] shadow-sm border border-gray-100 p-8 md:p-10 mb-10">
          <div className="flex items-center gap-3 mb-8">
            <Sparkles className="w-6 h-6 text-[#00A859]" />
            <h2 className="text-xl font-bold text-gray-900">Recommended for You</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Consultant Recommendation */}
            <div className="bg-[#F9F8F4] p-6 rounded-2xl border border-gray-50 flex flex-col h-full transition-transform hover:translate-y-[-4px] hover:shadow-md hover:border-gray-100">
              <div className="flex items-start gap-4 mb-4">
                <div className="w-14 h-14 rounded-full overflow-hidden flex-shrink-0 border-2 border-white shadow-sm">
                  <img 
                    src="https://i.pravatar.cc/150?img=32" 
                    alt="Sarah Chen"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">Sarah Chen</h3>
                  <p className="text-xs text-[#00A859] font-semibold">Senior Product Designer @ Meta</p>
                </div>
              </div>
              <p className="text-sm text-gray-600 leading-relaxed mb-6 italic flex-grow">
                "Expert in portfolio reviews and transitioning from UX to Product Design."
              </p>
              <button className="flex items-center text-sm font-bold text-[#00A859] hover:text-[#00904C] transition-colors mt-auto group">
                View Profile <ChevronRight className="w-4 h-4 ml-0.5 transition-transform group-hover:translate-x-1" />
              </button>
            </div>

            {/* Article Recommendation */}
            <div className="bg-[#F9F8F4] p-6 rounded-2xl border border-gray-50 flex flex-col h-full transition-transform hover:translate-y-[-4px] hover:shadow-md hover:border-gray-100">
              <div className="flex items-start gap-4 mb-4">
                <div className="w-12 h-12 bg-[#E6F7ED] rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm">
                  <FileText className="w-6 h-6 text-[#00A859]" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">Salary Negotiation Guide</h3>
                  <p className="text-xs text-gray-500 font-medium">Published in Career Growth</p>
                </div>
              </div>
              <p className="text-sm text-gray-600 leading-relaxed mb-6 flex-grow">
                Master the art of the ask with our comprehensive guide on tech salary structures.
              </p>
              <button className="flex items-center text-sm font-bold text-[#00A859] hover:text-[#00904C] transition-colors mt-auto group">
                Read Article <ChevronRight className="w-4 h-4 ml-0.5 transition-transform group-hover:translate-x-1" />
              </button>
            </div>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <Link 
            to="/consultation" 
            className="bg-[#172B4D] text-white px-10 py-4 rounded-xl font-bold hover:bg-[#253858] transition-all min-w-[200px] text-center shadow-lg active:scale-[0.98]"
          >
            Return to Hub
          </Link>
          <button className="flex items-center justify-center gap-2 bg-white border border-gray-200 text-gray-800 px-8 py-4 rounded-xl font-bold hover:bg-gray-50 transition-all min-w-[200px] shadow-sm active:scale-[0.98]">
            <Share2 className="w-4 h-4" />
            Share Experience
          </button>
        </div>
      </main>
    </div>
  );
};

export default ThankYouFeedback;
