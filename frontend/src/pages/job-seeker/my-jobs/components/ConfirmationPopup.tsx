import React from 'react';

interface ConfirmationPopupProps {
    message: string;
    onConfirm: () => void;
    onCancel: () => void;
    type?: 'rejection' | 'application';
}

export const ConfirmationPopup: React.FC<ConfirmationPopupProps> = ({
    message,
    onConfirm,
    onCancel,
    type = 'rejection',
}) => {
    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-md w-full p-6 shadow-xl">
                {/* Icon */}
                <div className="flex justify-center mb-4">
                    {type === 'application' ? (
                        <div className="text-6xl">🐼</div>
                    ) : (
                        <div className="text-6xl">❓</div>
                    )}
                </div>

                {/* Message */}
                <h3 className="text-xl font-semibold text-center mb-2">
                    {type === 'application' ? 'Have you submitted your application?' : 'Confirm Action'}
                </h3>
                <p className="text-gray-600 text-center mb-6">{message}</p>

                {/* Buttons */}
                <div className="flex flex-col gap-3">
                    <button
                        onClick={onConfirm}
                        className="w-full bg-green-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-green-700 transition-colors"
                    >
                        {type === 'application' ? 'Yes, I applied!' : 'Confirm Reject'}
                    </button>
                    <button
                        onClick={onCancel}
                        className="w-full bg-white text-gray-700 py-3 px-4 rounded-lg font-medium border border-gray-300 hover:bg-gray-50 transition-colors"
                    >
                        {type === 'application' ? "No, I didn't apply" : 'Cancel'}
                    </button>
                </div>
            </div>
        </div>
    );
};
