import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import { getApiUrl } from '../../../../config/api';
import { 
  ArrowLeft, 
  Star,
  CheckCircle2,
  Loader2
} from 'lucide-react';

interface SessionData {
  id: number | string;
  status: number;
  has_feedback?: boolean;
  user_feedback?: {
    id: number;
    rating: number;
    feedback?: string;
  } | null;
  consultant: {
    consultant: {
      first_name: string;
      last_name: string;
      avatar: string;
    }
  };
  service: {
    service: string;
  };
}

const SESSION_STATUS = {
  COMPLETED: 6,
} as const;

const getInitial = (name?: string) => {
  const value = String(name || '').trim();
  return value ? value.charAt(0).toUpperCase() : 'C';
};

const ConsultationReview: React.FC = () => {
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  
  const [session, setSession] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [rating, setRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [review, setReview] = useState('');
  const [readOnlyMode, setReadOnlyMode] = useState(false);

  useEffect(() => {
    const fetchSession = async () => {
      try {
        const token = await getToken();
        const response = await axios.get(getApiUrl(`/api/consultations/my-sessions/${id}`), {
          headers: { Authorization: `Bearer ${token}` }
        });
        const sessionData = response.data || null;
        setSession(sessionData);

        if (sessionData?.user_feedback) {
          setRating(Number(sessionData.user_feedback.rating || 5));
          setReview(String(sessionData.user_feedback.feedback || ''));
        }

        const requestedView = searchParams.get('mode') === 'view';
        setReadOnlyMode(Boolean(requestedView && sessionData?.has_feedback));
      } catch (error) {
        console.error('Error fetching session details:', error);
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchSession();
  }, [id, getToken, searchParams]);

  const tags = [
    "Expert Advice", 
    "Great Communication", 
    "Highly Practical", 
    "Actionable Insights", 
    "Patient & Empathetic"
  ];

  const toggleTag = (tag: string) => {
    setSelectedTags(prev => 
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async () => {
    if (!id) return;
    if (readOnlyMode) return;
    const trimmedReview = review.trim();
    const hasWrittenReview = trimmedReview.length > 0;
    const hasQuickTags = selectedTags.length > 0;

    if (!hasWrittenReview && !hasQuickTags) return;

    setSubmitting(true);
    try {
      const token = await getToken();
      if (!token) {
        throw new Error('Unable to authenticate your request.');
      }

      const feedbackParts: string[] = [];
      if (hasWrittenReview) {
        feedbackParts.push(trimmedReview);
      }
      if (hasQuickTags) {
        feedbackParts.push(`Key Highlights: ${selectedTags.join(', ')}`);
      }

      const combinedFeedback = feedbackParts.join('\n\n');

      await axios.post(getApiUrl(`/api/consultations/my-sessions/${id}/feedback`), {
        rating: Number(rating),
        feedback: combinedFeedback,
        review: combinedFeedback,
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      navigate('/consultation/thank-you'); 
    } catch (error: any) {
      console.error('Error submitting feedback:', error);
      alert(error?.response?.data?.message || 'Failed to submit feedback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F9F8F4] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-12 h-12 text-[#00A859] animate-spin" />
          <p className="text-gray-500 font-medium">Loading session details...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-[#F9F8F4] flex flex-col items-center justify-center p-4">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Session Not Found</h2>
        <Link to="/consultation" className="text-[#00A859] font-bold hover:underline">
          Return to Consultation Hub
        </Link>
      </div>
    );
  }

  const consultantName = `${session.consultant.consultant.first_name} ${session.consultant.consultant.last_name}`;
  const isCompletedSession = Number(session.status) === SESSION_STATUS.COMPLETED;

  if (!isCompletedSession) {
    return (
      <div className="min-h-screen bg-[#F9F8F4] flex flex-col items-center justify-center p-4">
        <h2 className="text-2xl font-bold text-gray-900 mb-4 text-center">
          Feedback is available after session completion
        </h2>
        <p className="text-gray-500 text-sm mb-6 text-center max-w-md">
          You can submit or view feedback once this consultation is marked as completed.
        </p>
        <button
          type="button"
          onClick={() => navigate(`/consultation/session/${session.id}`)}
          className="bg-[#00A859] text-white font-bold px-5 py-2.5 rounded-lg hover:bg-[#00904C]"
        >
          Back to Session
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F9F8F4] font-sans text-slate-800 p-4 md:p-8">
      {/* Header / Navigation */}
      <nav className="max-w-4xl mx-auto mb-8">
        <Link to="/consultation" className="flex items-center text-[#00A859] font-bold hover:opacity-80 transition-opacity">
          <ArrowLeft className="w-5 h-5 mr-2" />
          Go to Consultation Hub
        </Link>
      </nav>

      <main className="max-w-3xl mx-auto flex flex-col items-center">
        {/* Profile Section */}
        <div className="relative mb-6">
          {session.consultant.consultant.avatar ? (
            <div className="w-24 h-24 rounded-full border-4 border-white shadow-md overflow-hidden bg-slate-200">
              <img
                src={session.consultant.consultant.avatar}
                alt={consultantName}
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="w-24 h-24 rounded-full border-4 border-white shadow-md bg-emerald-100 text-emerald-700 flex items-center justify-center text-3xl font-bold">
              {getInitial(session.consultant.consultant.first_name)}
            </div>
          )}
          {/* Badge Icon */}
          <div className="absolute bottom-1 right-1 bg-[#00A859] rounded-full p-1.5 border-2 border-white shadow-sm flex items-center justify-center">
            <CheckCircle2 className="w-3.5 h-3.5 text-white" />
          </div>
        </div>

        <h1 className="text-2xl md:text-3xl font-bold mb-3 text-center text-gray-900">
          {readOnlyMode ? 'Your Consultation Feedback for' : 'Rate Your Consultation with'} {consultantName}
        </h1>
        <p className="text-gray-500 max-w-md mx-auto text-sm text-center leading-relaxed mb-10">
          Your feedback helps {session.consultant.consultant.first_name} improve and assists other mentees in finding the right mentor for their career journey.
        </p>

        {/* Rating Card */}
        <div className="w-full bg-white rounded-4xl shadow-sm border border-gray-100 p-8 md:p-12 mb-8">
          
          {/* Overall Experience */}
          <div className="text-center mb-10">
            <span className="text-[10px] uppercase tracking-widest font-bold text-gray-400 block mb-4">
              OVERALL EXPERIENCE
            </span>
            <div className="flex justify-center gap-3">
              {[1, 2, 3, 4, 5].map((star) => (
                <button 
                  key={star} 
                  type="button"
                  onClick={() => setRating(star)}
                  disabled={readOnlyMode}
                  className={`transition-all transform active:scale-90 hover:scale-110 ${readOnlyMode ? 'cursor-default' : ''}`}
                >
                  <Star 
                    className={`w-12 h-12 transition-colors ${star <= rating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-gray-200'}`} 
                    strokeWidth={1.5}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Quick Feedback Tags */}
          <div className="text-center mb-12">
            <span className="text-[10px] uppercase tracking-widest font-bold text-gray-400 block mb-6">
              QUICK FEEDBACK
            </span>
            <div className="flex flex-wrap justify-center gap-3">
              {tags.map((tag) => {
                const isSelected = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    disabled={readOnlyMode}
                    className={`px-6 py-3 rounded-full text-xs font-bold border-2 transition-all ${
                      isSelected 
                        ? 'bg-[#EBF7EF] border-[#00A859] text-[#00A859]' 
                        : 'bg-white border-gray-100 text-gray-500 hover:border-gray-200 shadow-sm'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Written Review */}
          <div className="mb-10">
            <span className="text-[10px] uppercase tracking-widest font-bold text-gray-400 block mb-4">
              WRITTEN REVIEW
            </span>
            <textarea
              className="w-full h-36 p-5 rounded-2xl border border-gray-100 bg-gray-50 text-[14px] resize-none focus:outline-none focus:ring-2 focus:ring-[#00A859]/20 focus:border-[#00A859] transition-all placeholder:text-gray-300 shadow-inner"
              placeholder={`Share your experience working with ${session.consultant.consultant.first_name}. What was most helpful?`}
              value={review}
              onChange={(e) => setReview(e.target.value)}
              readOnly={readOnlyMode}
            />
            <div className="flex justify-between mt-3 px-1">
              <p className="text-[10px] text-gray-400 font-medium">
                Add written review or select quick feedback tags.
              </p>
              <p className={`text-[10px] font-bold ${review.trim().length > 0 ? 'text-[#00A859]' : 'text-gray-300'}`}>
                {review.trim().length} characters
              </p>
            </div>
          </div>

          {/* Submit Button */}
          {readOnlyMode ? (
            <button
              type="button"
              onClick={() => setReadOnlyMode(false)}
              className="w-full bg-white border-2 border-[#00A859] text-[#00A859] font-bold py-4 rounded-xl transition-all"
            >
              Edit Feedback
            </button>
          ) : (
            <button 
              type="button"
              onClick={handleSubmit}
              disabled={submitting || (review.trim().length === 0 && selectedTags.length === 0)}
              className="w-full bg-[#00A859] hover:bg-[#00904C] text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-green-100 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  Submitting Review...
                </>
              ) : session.has_feedback ? 'Update Review' : 'Submit Review'}
            </button>
          )}
        </div>

        {/* Footer Disclaimer */}
        <p className="text-center text-[11px] text-gray-400 leading-relaxed max-w-lg">
          Your review will be shared publicly on {session.consultant.consultant.first_name}'s profile. You can view it later in your <Link to="/consultation" className="underline font-bold hover:text-gray-600 transition-colors">Session History</Link>.
        </p>
      </main>
    </div>
  );
};

export default ConsultationReview;
