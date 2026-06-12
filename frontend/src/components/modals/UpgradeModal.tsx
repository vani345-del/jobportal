import React from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Sparkles, TrendingUp, Zap, Clock, Filter } from 'lucide-react';

interface UpgradeModalProps {
    isOpen: boolean;
    onClose: () => void;
    message?: string;
    current?: number;
    max?: number;
    planName?: string;
    featureType?: 'resume' | 'cover_letter' | 'ats' | 'match' | 'apply' | 'filters';
    usageStats?: any;
}

const UpgradeModal: React.FC<UpgradeModalProps> = ({
    isOpen,
    onClose,
    message,
    current = 0,
    max = 1,
    planName = 'free',
    featureType = 'resume',
    usageStats,
}) => {
    const navigate = useNavigate();

    if (!isOpen) return null;

    const handleUpgrade = () => {
        navigate('/pricing');
        onClose();
    };

    // Get current and max values from usageStats based on featureType
    const getCurrentAndMax = () => {
        const resolvedPlanName = usageStats?.planName || planName;
        if (usageStats) {
            switch (featureType) {
                case 'cover_letter':
                    return {
                        current: usageStats.coverLetters?.current || 0,
                        max: usageStats.coverLetters?.max || 1,
                        planName: resolvedPlanName
                    };
                case 'resume':
                    return {
                        current: usageStats.resumes?.current || 0,
                        max: usageStats.resumes?.max || 1,
                        planName: resolvedPlanName
                    };
                case 'ats':
                    return {
                        current: usageStats.atsRuns?.current || 0,
                        max: usageStats.atsRuns?.max || 1,
                        planName: resolvedPlanName
                    };
                case 'match':
                    return {
                        current: usageStats.jobMatches?.current || 0,
                        max: usageStats.jobMatches?.max || 1,
                        planName: resolvedPlanName
                    };
                case 'apply':
                    return {
                        current: usageStats.jobApplies?.current || 0,
                        max: usageStats.jobApplies?.max || 1,
                        planName: resolvedPlanName
                    };
                default:
                    return { current, max, planName: resolvedPlanName };
            }
        }
        return { current, max, planName: resolvedPlanName };
    };

    const { current: actualCurrent, max: actualMax, planName: actualPlanName } = getCurrentAndMax();

    // Dynamic content based on feature type
    const getFeatureDisplayName = () => {
        switch (featureType) {
            case 'cover_letter':
                return 'Cover Letters';
            case 'resume':
                return 'Resumes';
            case 'ats':
                return 'ATS Scans';
            case 'match':
                return 'Job Matches';
            case 'apply':
                return 'Job Applications';
            case 'filters':
                return 'Premium Filters';
            default:
                return 'Resumes';
        }
    };

    const getFeatureUsageText = () => {
        const featureName = getFeatureDisplayName();
        const usedCount = actualCurrent;
        return `${usedCount} / ${actualMax} ${featureName} Used`;
    };

    const getDefaultMessage = () => {
        if (featureType === 'filters') {
            if (actualPlanName.toLowerCase() === 'basic') {
                return "Unlock the advanced 12h job posting filter by upgrading to Premium. Be the first to apply to new roles!";
            }
            return "Unlock advanced 12h and 24h job posting filters by upgrading to Premium. Be the first to apply to new roles!";
        }
        const featureName = getFeatureDisplayName().toLowerCase();
        return `You've reached your plan limit. Upgrade to continue creating professional ${featureName} and unlock premium features!`;
    };

    const getFeatureCards = () => {
        switch (featureType) {
            case 'filters':
                return [
                    {
                        icon: Clock,
                        color: 'emerald',
                        title: 'Real-time Filters',
                        description: actualPlanName.toLowerCase() === 'basic' ? 'Access the 12h job posting filter' : 'Access 12h and 24h job posting filters'
                    },
                    {
                        icon: Filter,
                        color: 'blue',
                        title: 'Advanced Search',
                        description: 'Pinpoint the exact jobs you want'
                    },
                    {
                        icon: Zap,
                        color: 'purple',
                        title: 'Apply Faster',
                        description: 'Be the first to apply to new roles'
                    }
                ];
            case 'cover_letter':
                return [
                    {
                        icon: TrendingUp,
                        color: 'emerald',
                        title: 'More Cover Letters',
                        description: 'Create up to 10 cover letters per month'
                    },
                    {
                        icon: Zap,
                        color: 'blue',
                        title: 'AI Optimization',
                        description: 'Unlimited AI-powered cover letter tailoring'
                    },
                    {
                        icon: Sparkles,
                        color: 'purple',
                        title: 'Premium Support',
                        description: 'Priority email and chat support'
                    }
                ];
            case 'resume':
            default:
                return [
                    {
                        icon: TrendingUp,
                        color: 'emerald',
                        title: 'More Resumes',
                        description: 'Create up to 10 resumes per month'
                    },
                    {
                        icon: Zap,
                        color: 'blue',
                        title: 'AI Optimization',
                        description: 'Unlimited AI-powered resume tailoring'
                    },
                    {
                        icon: Sparkles,
                        color: 'purple',
                        title: 'Premium Support',
                        description: 'Priority email and chat support'
                    }
                ];
        }
    };

    const featureCards = getFeatureCards();

    return (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300 max-h-[90vh] flex flex-col">
                {/* Close Button */}
                <button
                    onClick={onClose}
                    className="absolute top-3 right-3 z-10 p-2 rounded-full bg-white/80 hover:bg-white transition-colors"
                >
                    <X size={20} className="text-gray-600" />
                </button>

                {/* Header Image */}
                <div className="relative h-32 sm:h-40 md:h-48 bg-gradient-to-br from-emerald-500 to-teal-600 overflow-hidden">
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1774852687/articles/applying-more-isn-t-always-the-best-job-strategy-1774852685756.png"
                        alt="Upgrade"
                        className="w-full h-full object-cover opacity-20"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                        <div className="text-center text-white">
                            <Sparkles size={48} className="mx-auto mb-3" />
                            <h2 className="text-3xl font-bold">Upgrade Your Plan</h2>
                        </div>
                    </div>
                </div>

                {/* Content */}
                <div className="p-5 sm:p-6 md:p-8 overflow-y-auto flex-1">
                    {/* Usage Stats */}
                    <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-semibold text-amber-900">
                                Current Plan: <span className="uppercase">{actualPlanName}</span>
                            </span>
                            {featureType !== 'filters' && (
                                <span className="text-sm font-semibold text-amber-900">
                                    {getFeatureUsageText()}
                                </span>
                            )}
                        </div>
                        {featureType !== 'filters' && (
                            <div className="w-full bg-amber-200 rounded-full h-2">
                                <div
                                    className="bg-amber-600 h-2 rounded-full transition-all duration-500"
                                    style={{ width: `${actualMax > 0 ? Math.min((actualCurrent / actualMax) * 100, 100) : 100}%` }}
                                />
                            </div>
                        )}
                    </div>

                    {/* Message */}
                    <div className="mb-6 text-center">
                        <p className="text-lg text-gray-700 leading-relaxed">
                            {message || getDefaultMessage()}
                        </p>
                    </div>

                    {/* Features */}
                    <div className="mb-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                        {featureCards.map((card, index) => {
                            const IconComponent = card.icon;
                            const colorClasses = {
                                emerald: 'bg-emerald-50 text-emerald-600',
                                blue: 'bg-blue-50 text-blue-600',
                                purple: 'bg-purple-50 text-purple-600'
                            };
                            
                            return (
                                <div key={index} className={`flex items-start gap-3 p-4 ${colorClasses[card.color as keyof typeof colorClasses].split(' ')[0]} rounded-lg`}>
                                    <IconComponent size={24} className={`${colorClasses[card.color as keyof typeof colorClasses].split(' ')[1]} flex-shrink-0 mt-1`} />
                                    <div>
                                        <h4 className="font-semibold text-gray-900 mb-1">{card.title}</h4>
                                        <p className="text-sm text-gray-600">{card.description}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col sm:flex-row gap-3">
                        <button
                            onClick={onClose}
                            className="w-full sm:flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 font-semibold rounded-lg hover:bg-gray-50 transition-colors"
                        >
                            Go Back
                        </button>
                        <button
                            onClick={handleUpgrade}
                            className="w-full sm:flex-1 px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-semibold rounded-lg hover:from-emerald-700 hover:to-teal-700 transition-all shadow-lg hover:shadow-xl"
                        >
                            View Plans & Upgrade
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default UpgradeModal;
