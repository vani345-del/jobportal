import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Sparkles } from 'lucide-react';

interface SubscriptionLimitOverlayProps {
    isLimitReached: boolean;
    current: number;
    max: number;
    planName: string;
    featureName: string;
    children: React.ReactNode;
    className?: string;
}

const SubscriptionLimitOverlay: React.FC<SubscriptionLimitOverlayProps> = ({
    isLimitReached,
    current,
    max,
    planName,
    featureName,
    children,
    className = '',
}) => {
    const navigate = useNavigate();

    if (!isLimitReached) {
        return <>{children}</>;
    }

    return (
        <div className={`relative overflow-hidden ${className}`}>
            {/* Blurred content */}
            <div className="pointer-events-none select-none opacity-40 blur-sm">
                {children}
            </div>
            
            {/* Overlay */}
            <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px]" />
            
            {/* Upgrade card */}
            <div className="absolute inset-0 flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 max-w-sm w-full text-center">
                    <div className="w-16 h-16 bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Lock size={28} className="text-white" />
                    </div>
                    
                    <h3 className="text-xl font-bold text-gray-900 mb-2">
                        {featureName} Limit Reached
                    </h3>
                    
                    <p className="text-sm text-gray-600 mb-4">
                        You've used <span className="font-bold text-gray-900">{current} out of {max}</span> {featureName.toLowerCase()} 
                        {max === 1 ? '' : 's'} this month on your <span className="font-semibold capitalize">{planName}</span> plan.
                    </p>
                    
                    <div className="bg-gray-50 rounded-lg p-3 mb-4">
                        <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
                            <span>Usage</span>
                            <span>{current}/{max}</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                            <div 
                                className="bg-gradient-to-r from-emerald-400 to-emerald-600 h-2 rounded-full transition-all duration-300"
                                style={{ width: `${Math.min((current / max) * 100, 100)}%` }}
                            />
                        </div>
                    </div>
                    
                    <button
                        onClick={() => navigate('/pricing')}
                        className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-semibold py-3 px-4 rounded-lg transition-all duration-200 flex items-center justify-center gap-2 shadow-lg hover:shadow-xl"
                    >
                        <Sparkles size={18} />
                        Upgrade Plan
                    </button>
                    
                    <p className="text-xs text-gray-500 mt-3">
                        Get unlimited access and premium features
                    </p>
                </div>
            </div>
        </div>
    );
};

export default SubscriptionLimitOverlay;