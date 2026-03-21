import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, XCircle, X } from 'lucide-react';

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
    duration = 4000,
}) => {
    useEffect(() => {
        const timer = setTimeout(() => {
            onClose();
        }, duration);

        return () => clearTimeout(timer);
    }, [duration, onClose]);

    const isSuccess = type === 'success';

    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        return () => setMounted(false);
    }, []);

    const toastContent = (
        <div className="fixed top-6 right-6 z-[99999] animate-in fade-in slide-in-from-top-4 duration-300">
            <div
                className={`
                    flex items-center gap-4 px-5 py-4 rounded-2xl shadow-2xl min-w-[320px] max-w-md
                    ${isSuccess
                        ? 'bg-[#059669] text-white shadow-emerald-200/50'
                        : 'bg-red-600 text-white shadow-red-200/50'}
                `}
            >
                <div className={`p-2 rounded-xl ${isSuccess ? 'bg-white/20 text-white' : 'bg-white/20 text-white'}`}>
                    {isSuccess ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
                </div>

                <div className="flex-1">
                    <p className="text-sm font-bold leading-tight">
                        {isSuccess ? 'Success' : 'Error'}
                    </p>
                    <p className="text-[13px] font-medium text-white/95 mt-0.5">
                        {message}
                    </p>
                </div>

                <button
                    onClick={onClose}
                    className="p-1.5 rounded-lg hover:bg-white/20 text-white/90 hover:text-white transition-colors"
                    aria-label="Close"
                >
                    <X size={16} />
                </button>
            </div>
        </div>
    );

    if (!mounted) return null;
    return createPortal(toastContent, document.body);
};
