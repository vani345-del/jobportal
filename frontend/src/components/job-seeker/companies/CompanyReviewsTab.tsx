import React, { useEffect, useState } from 'react';
import { Search, PenLine, Star, ThumbsUp, ThumbsDown, MoreVertical, Briefcase, MapPin } from 'lucide-react';
import { motion } from 'framer-motion';
import ReviewForm from './ReviewForm';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../../../store';
import { fetchCompanyReviews } from '../../../store/slices/companiesSlice';
import { useParams } from 'react-router-dom';
import { decodeId } from '../../../utils/idEncoder';
import { formatUtcToLocal } from '../../../lib/dateTime';

interface CompanyReviewsTabProps {
    companyName: string;
    logoUrl: string;
}

export interface ReviewCardProps {
    id: number;
    title: string;
    rating: number;
    role: string;
    employmentStatus: 'Current' | 'Former';
    tenure: string;
    location: string;
    date: string;
    isRecommended: boolean;
    isAnonymous: boolean;
    pros: string;
    cons: string;
    likes?: number;
    user?: {
        first_name: string;
        last_name: string;
        avatar: string;
    } | null;
}

const ReviewCard: React.FC<{ review: ReviewCardProps }> = ({ review }) => {
    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm hover:shadow-md transition-shadow relative"
        >
            {/* Header: Rating & Date */}
            <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                    <span className="text-xl font-bold text-gray-900">{review.rating}.0</span>
                    <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                                key={star}
                                size={16}
                                className={`${star <= review.rating
                                    ? 'text-[#059669] fill-[#059669]'
                                    : 'text-gray-200 fill-gray-200'
                                    }`}
                            />
                        ))}
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400 font-medium">{review.date}</span>
                    <button className="text-gray-300 hover:text-gray-600">
                        <MoreVertical size={18} />
                    </button>
                </div>
            </div>

            {/* Title & Role */}
            <h3 className="text-lg font-bold text-gray-900 mb-2">{review.title}</h3>
            <div className="flex items-center gap-2 mb-3 text-sm text-gray-600">
                <div className="p-1 bg-green-50 rounded-full">
                    <Briefcase size={14} className="text-[#059669]" />
                </div>
                <span className="font-medium">
                    {review.role}
                </span>
                {review.user ? (
                    <span className="text-gray-400 ml-1">
                        • by {review.user.first_name} {review.user.last_name}
                    </span>
                ) : (
                    <span className="text-gray-400 ml-1">
                        • by Anonymous Employee
                    </span>
                )}
            </div>

            {/* Tags: Status, Tenure, Location */}
            <div className="flex flex-wrap gap-2 mb-4">
                <span className={`px-3 py-1 text-xs font-semibold rounded-full border ${review.employmentStatus === 'Current'
                    ? 'bg-green-50 text-green-700 border-green-100'
                    : 'bg-gray-50 text-gray-600 border-gray-100'
                    }`}>
                    {review.employmentStatus} Employee
                </span>

                {review.tenure && (
                    <span className="px-3 py-1 bg-gray-50 text-gray-600 text-xs font-semibold rounded-full border border-gray-100">
                        {review.tenure}
                    </span>
                )}

                <span className="px-3 py-1 bg-blue-50 text-blue-600 text-xs font-semibold rounded-full border border-blue-100 flex items-center gap-1">
                    <MapPin size={12} />
                    {review.location}
                </span>
            </div>

            {/* Recommendation */}
            <div className={`flex items-center gap-2 mb-5 text-sm font-bold ${review.isRecommended ? 'text-[#059669]' : 'text-red-500'
                }`}>
                {review.isRecommended ? (
                    <>
                        <ThumbsUp size={16} className="fill-current" />
                        <span>Recommended</span>
                    </>
                ) : (
                    <>
                        <ThumbsDown size={16} className="fill-current" />
                        <span>Not Recommended</span>
                    </>
                )}
            </div>

            {/* Pros & Cons */}
            <div className="grid md:grid-cols-2 gap-6">
                <div>
                    <p className="text-xs font-bold text-[#059669] uppercase tracking-wider mb-1">Pros</p>
                    <p className="text-sm text-gray-600 leading-relaxed">{review.pros}</p>
                </div>
                <div>
                    <p className="text-xs font-bold text-red-500 uppercase tracking-wider mb-1">Cons</p>
                    <p className="text-sm text-gray-600 leading-relaxed">{review.cons}</p>
                </div>
            </div>
        </motion.div>
    );
};

const CompanyReviewsTab: React.FC<CompanyReviewsTabProps> = ({ companyName, logoUrl }) => {
    const { id } = useParams<{ id: string }>();
    const decodedCompanyId = decodeId(id);
    const companyId = parseInt(decodedCompanyId || '0', 10);
    const dispatch = useDispatch<AppDispatch>();
    const { companyReviews, status } = useSelector((state: RootState) => state.companies);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        if (companyId) {
            dispatch(fetchCompanyReviews(companyId));
        }
    }, [dispatch, companyId]);

    // Map backend data to ReviewCardProps
    const reviews: ReviewCardProps[] = companyReviews.map(review => ({
        id: review.id,
        title: review.review_title,
        rating: parseFloat(review.overall_rating.toString()),
        role: review.job_title || review.employment_status, // Fallback
        employmentStatus: review.employment_status === 'current' ? 'Current' : 'Former',
        tenure: review.tenure || 'N/A', // Make sure tenure is stored/mapped
        location: review.work_location || 'N/A',
        date: formatUtcToLocal(review.created_on, { format: 'MMM D, YYYY', fallback: '' }),
        isRecommended: review.recommend_company === 1,
        isAnonymous: review.is_anonymous ?? true,
        pros: review.pros,
        cons: review.cons,
        likes: review.helpful_count || 0,
        user: (review as any).user,
    }));

    const filteredReviews = reviews.filter((review) =>
        review.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        review.pros.toLowerCase().includes(searchTerm.toLowerCase()) ||
        review.cons.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const currentUserReview = companyReviews.find(r => r.user_id === 1);

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <h2 className="text-xl font-bold text-gray-900">
                    Employee Reviews {reviews.length > 0 && <span className="text-gray-400 font-normal">({reviews.length})</span>}
                </h2>
                <div className="flex gap-3 w-full md:w-auto">
                    <div className="relative flex-1 md:w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                        <input
                            type="text"
                            placeholder="Search reviews"
                            className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <button
                        onClick={() => setIsFormOpen(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-[#059669] text-white rounded-lg font-medium hover:bg-[#047857] transition-colors whitespace-nowrap"
                    >
                        <PenLine size={18} />
                        {currentUserReview ? 'Edit Review' : 'Write a Review'}
                    </button>
                </div>
            </div>

            <div className="space-y-4">
                {status === 'loading' ? (
                    <div className="text-center py-10 text-gray-500">Loading reviews...</div>
                ) : filteredReviews.length > 0 ? (
                    filteredReviews.map((review) => (
                        <ReviewCard key={review.id} review={review} />
                    ))
                ) : (
                    <div className="text-center py-12 bg-gray-50 rounded-xl border border-gray-100">
                        <p className="text-gray-500 font-medium">No reviews yet. Be the first to review {companyName}!</p>
                    </div>
                )}
            </div>

            <ReviewForm
                isOpen={isFormOpen}
                onClose={() => setIsFormOpen(false)}
                companyName={companyName}
                companyLogo={logoUrl}
                companyId={companyId}
                existingReview={currentUserReview}
            />
        </div>
    );
};

export default CompanyReviewsTab;
