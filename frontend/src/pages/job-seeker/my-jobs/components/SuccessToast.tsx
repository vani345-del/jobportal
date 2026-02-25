import React, { useEffect } from 'react';

interface SuccessToastProps {
    message: string;
    type?: 'success' | 'error';
    onClose: () => void;
    duration?: number;
}

export const SuccessToast: React.FC<SuccessToastProps> = ({
    message,
    type = 'success',
    onClose,
    duration = 3000,
}) => {
    useEffect(() => {
        const timer = setTimeout(() => {
            onClose();
        }, duration);

        return () => clearTimeout(timer);
    }, [duration, onClose]);

    return (
        <div className="fixed top-4 right-4 z-50 animate-fade-in">
            <div
                className={`
          flex items-center gap-3 px-6 py-4 rounded-lg shadow-lg max-w-md
          ${type === 'success' ? 'bg-green-100 text-green-800 border border-green-200' : 'bg-red-100 text-red-800 border border-red-200'}
        `}
            >
                <div className="text-2xl">{type === 'success' ? '✅' : '❌'}</div>
                <p className="font-medium">{message}</p>
                <button
                    onClick={onClose}
                    className="ml-auto text-gray-500 hover:text-gray-700 transition-colors"
                >
                    ✕
                </button>
            </div>
        </div>
    );
};
