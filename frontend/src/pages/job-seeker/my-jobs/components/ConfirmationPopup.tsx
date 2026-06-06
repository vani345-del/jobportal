import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CircleCheck, HelpCircle, X } from 'lucide-react';

interface ConfirmationPopupProps {
    message: string;
    onConfirm: () => void;
    onCancel: () => void;
    type?: 'rejection' | 'application';
    isLoading?: boolean;
}

export const ConfirmationPopup: React.FC<ConfirmationPopupProps> = ({
    message,
    onConfirm,
    onCancel,
    type = 'rejection',
    isLoading = false,
}) => {
    const isApplication = type === 'application';

    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        return () => setMounted(false);
    }, []);

    const popupContent = (
        <div className="fixed inset-0 z-[99998] flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
            {/* Overlay */}
            <div
                className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-sm transition-opacity animate-in fade-in duration-300"
                onClick={!isLoading ? onCancel : undefined}
            />

            {/* Modal Card */}
            <div className="relative bg-white rounded-3xl sm:rounded-[2rem] max-w-[340px] sm:max-w-md w-full p-6 sm:p-8 shadow-2xl border border-gray-100 animate-in zoom-in-95 fade-in duration-300">
                {/* Close Button */}
                <button
                    onClick={onCancel}
                    disabled={isLoading}
                    className="absolute top-4 right-4 sm:top-6 sm:right-6 p-2 rounded-xl hover:bg-gray-50 text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50"
                >
                    <X size={20} />
                </button>

                {/* Icon Header */}
                <div className="flex flex-col items-center text-center mb-5 sm:mb-6">
                    <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-[1.5rem] flex items-center justify-center mb-4 ${isApplication ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                        {isApplication ? (
                            <CircleCheck className="w-8 h-8 sm:w-10 sm:h-10 stroke-[1.5]" />
                        ) : (
                            <HelpCircle className="w-8 h-8 sm:w-10 sm:h-10 stroke-[1.5]" />
                        )}
                    </div>

                    <h3 className="text-xl sm:text-2xl font-black text-[#111827] tracking-tight">
                        {isApplication ? 'Applied Already?' : 'Are you sure?'}
                    </h3>
                    <p className="text-gray-500 text-sm sm:text-base font-medium mt-2 leading-relaxed">
                        {message}
                    </p>
                </div>

                {/* Buttons */}
                <div className="flex flex-col gap-2 sm:gap-3">
                    <button
                        onClick={onConfirm}
                        disabled={isLoading}
                        className={`w-full py-3 sm:py-4 px-5 sm:px-6 rounded-xl sm:rounded-2xl font-bold text-sm transition-all shadow-lg active:scale-[0.98] ${isLoading ? 'opacity-70 cursor-wait' : ''} ${isApplication
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-200/50'
                                : 'bg-gray-900 text-white hover:bg-black shadow-gray-200/50'
                            }`}
                    >
                        {isLoading ? 'Processing...' : (isApplication ? 'Yes, I applied!' : 'Confirm Action')}
                    </button>
                    <button
                        onClick={onCancel}
                        disabled={isLoading}
                        className={`w-full py-3 sm:py-4 px-5 sm:px-6 rounded-xl sm:rounded-2xl font-bold text-sm border border-gray-100 text-gray-600 hover:bg-gray-50 transition-all active:scale-[0.98] ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                        {isApplication ? "No, I haven't yet" : 'Cancel'}
                    </button>
                </div>
            </div>
        </div>
    );

    if (!mounted) return null;
    return createPortal(popupContent, document.body);
};
