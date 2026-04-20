import React from 'react';

interface TrialSuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  daysRemaining: number;
  expiryDate: string;
  planName: string;
  features: string[];
}

/**
 * TRIAL SUCCESS MODAL
 *
 * Shows when user starts free trial
 */
export const TrialSuccessModal: React.FC<TrialSuccessModalProps> = ({
  isOpen,
  onClose,
  daysRemaining,
  expiryDate,
  planName,
  features,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl p-8 max-w-md w-full mx-4 text-center">
        <div className="text-4xl mb-4">🎉</div>

        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          Your {planName} Trial is Active!
        </h2>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 my-6">
          <p className="text-sm text-gray-600 mb-1">Trial Period</p>
          <p className="text-2xl font-semibold text-blue-600 mb-2">
            {daysRemaining} Days
          </p>
          <p className="text-xs text-gray-500">
            Expires on {new Date(expiryDate).toLocaleDateString()}
          </p>
        </div>

        <div className="text-left mb-6">
          <h3 className="font-semibold text-gray-900 mb-3">What's Included:</h3>
          <ul className="space-y-2">
            {features.map((feature, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm text-gray-700">
                <span className="text-green-600 font-bold mt-0.5">✓</span>
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-gray-500 mb-6">
          No credit card required. Your trial expires after {daysRemaining} days. Upgrade anytime
          to get continued access.
        </p>

        <button
          onClick={() => {
            onClose();
            window.location.href = '/dashboard';
          }}
          className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
        >
          Continue to Dashboard
        </button>
      </div>
    </div>
  );
};

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  featureName: string;
  currentUsage: number;
  maxUsage: number;
  message?: string;
}

/**
 * UPGRADE MODAL
 *
 * Shows when user hits usage limit
 */
export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  isOpen,
  onClose,
  featureName,
  currentUsage,
  maxUsage,
  message,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl p-8 max-w-md w-full mx-4 text-center">
        <div className="text-4xl mb-4">📊</div>

        <h2 className="text-2xl font-bold text-gray-900 mb-4">Limit Reached</h2>

        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <p className="text-sm text-gray-600 mb-2">
            You've used {currentUsage} out of {maxUsage} {featureName}
          </p>
          <div className="w-full bg-red-200 rounded-full h-2">
            <div className="h-2 bg-red-600 rounded-full" style={{ width: '100%' }} />
          </div>
        </div>

        {message && (
          <p className="text-sm text-gray-700 mb-6">{message}</p>
        )}

        <div className="bg-gray-50 rounded-lg p-4 mb-6 text-left">
          <h3 className="font-semibold text-gray-900 mb-3">Upgrade to get more:</h3>
          <ul className="space-y-2 text-sm text-gray-700">
            <li>✓ Increase your limits</li>
            <li>✓ Get premium features</li>
            <li>✓ Priority support</li>
            <li>✓ Early access to new tools</li>
          </ul>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Close
          </button>
          <button
            onClick={() => {
              onClose();
              window.location.href = '/pricing';
            }}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold"
          >
            Upgrade Now
          </button>
        </div>
      </div>
    </div>
  );
};

interface TrialExpiredModalProps {
  isOpen: boolean;
  onClose: () => void;
  expiryDate: string;
}

/**
 * TRIAL EXPIRED MODAL
 *
 * Shows when trial expires
 */
export const TrialExpiredModal: React.FC<TrialExpiredModalProps> = ({
  isOpen,
  onClose,
  expiryDate,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl p-8 max-w-md w-full mx-4 text-center">
        <div className="text-4xl mb-4">⏰</div>

        <h2 className="text-2xl font-bold text-gray-900 mb-2">Trial Expired</h2>

        <p className="text-gray-600 mb-6">
          Your 15-day trial ended on {new Date(expiryDate).toLocaleDateString()}. Upgrade to
          continue using premium features.
        </p>

        <div className="bg-gray-50 rounded-lg p-4 mb-6 text-left">
          <h3 className="font-semibold text-gray-900 mb-3">Continue with Basic Plan:</h3>
          <ul className="space-y-2 text-sm text-gray-700">
            <li>✓ 3 resumes/month</li>
            <li>✓ 50 job applications/month</li>
            <li>✓ 20 ATS scans/month</li>
            <li>✓ Only $9.99/month</li>
          </ul>
        </div>

        <button
          onClick={() => {
            onClose();
            window.location.href = '/pricing';
          }}
          className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
        >
          Upgrade Now
        </button>

        <button
          onClick={onClose}
          className="w-full mt-3 px-6 py-2 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
        >
          Maybe Later
        </button>
      </div>
    </div>
  );
};
