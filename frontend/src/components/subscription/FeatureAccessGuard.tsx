import React, { useEffect, useState } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { useSubscription } from '../../context/SubscriptionContext';

interface FeatureAccessGuardProps {
  featureAction: 'resume' | 'cover_letter' | 'ats' | 'match' | 'apply';
  children: React.ReactNode;
  fallback?: React.ReactNode;
  onRestricted?: (message: string) => void;
}

/**
 * FEATURE ACCESS GUARD COMPONENT
 *
 * Usage:
 * <FeatureAccessGuard featureAction="resume">
 *   <ResumeBuilder />
 * </FeatureAccessGuard>
 *
 * This component:
 * 1. Checks if user is signed in
 * 2. Checks if trial is not expired
 * 3. Checks if usage limit not exceeded
 * 4. Shows upgrade modal if limit reached
 * 5. Shows trial expiration warning if expiring soon
 */
export const FeatureAccessGuard: React.FC<FeatureAccessGuardProps> = ({
  featureAction,
  children,
  fallback,
  onRestricted,
}) => {
  const { isSignedIn, isLoaded } = useAuth();
  const { trialStatus, usageStats, canPerformAction } = useSubscription();
  const [isAllowed, setIsAllowed] = useState(true);
  const [restrictionMessage, setRestrictionMessage] = useState('');

  useEffect(() => {
    if (!isLoaded || !isSignedIn) {
      setIsAllowed(true);
      return;
    }

    if (!trialStatus) {
      setIsAllowed(true);
      return;
    }

    // Check 1: Trial expired
    if (!trialStatus.isTrialActive && trialStatus.daysRemaining <= 0) {
      setIsAllowed(false);
      const msg = trialStatus.message || 'Your trial has expired. Please upgrade to continue.';
      setRestrictionMessage(msg);
      onRestricted?.(msg);
      return;
    }

    // Check 2: Usage limit exceeded
    if (!canPerformAction(featureAction)) {
      setIsAllowed(false);
      const usage = usageStats?.[featureAction];
      const msg = usage
        ? `Limit reached: ${usage.current}/${usage.max} ${featureAction} used. Please upgrade.`
        : `You have reached the limit for this feature. Please upgrade.`;
      setRestrictionMessage(msg);
      onRestricted?.(msg);
      return;
    }

    setIsAllowed(true);
    setRestrictionMessage('');
  }, [isLoaded, isSignedIn, trialStatus, usageStats, canPerformAction, featureAction, onRestricted]);

  if (!isAllowed && fallback) {
    return <>{fallback}</>;
  }

  if (!isAllowed) {
    return (
      <div className="p-8 text-center bg-red-50 border border-red-200 rounded-lg">
        <h3 className="text-lg font-semibold text-red-900 mb-2">Feature Limit Reached</h3>
        <p className="text-red-700 mb-4">{restrictionMessage}</p>
        <button
          onClick={() => window.location.href = '/pricing'}
          className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Upgrade Now
        </button>
      </div>
    );
  }

  return <>{children}</>;
};

/**
 * TRIAL EXPIRATION WARNING COMPONENT
 *
 * Shows warning if trial expiring soon
 */
export const TrialExpiringWarning: React.FC = () => {
  const { trialStatus } = useSubscription();

  if (!trialStatus?.isTrialActive || !trialStatus.daysRemaining || trialStatus.daysRemaining > 3) {
    return null;
  }

  return (
    <div className="mb-4 p-3 bg-yellow-100 border border-yellow-400 rounded-lg flex items-center justify-between">
      <div>
        <p className="text-sm font-semibold text-yellow-800">
          ⏰ Your trial expires in {trialStatus.daysRemaining} day{trialStatus.daysRemaining !== 1 ? 's' : ''}
        </p>
        <p className="text-xs text-yellow-700 mt-1">
          Upgrade now to keep using premium features
        </p>
      </div>
      <button
        onClick={() => window.location.href = '/pricing'}
        className="px-4 py-2 bg-yellow-600 text-white rounded text-sm hover:bg-yellow-700 whitespace-nowrap ml-4"
      >
        Upgrade
      </button>
    </div>
  );
};

/**
 * USAGE DISPLAY COMPONENT
 *
 * Shows current usage vs limit
 */
interface UsageDisplayProps {
  feature: string;
  label?: string;
}

export const UsageDisplay: React.FC<UsageDisplayProps> = ({ feature, label }) => {
  const { usageStats } = useSubscription();

  const stats = usageStats?.[feature];
  if (!stats) return null;

  const percentage = (stats.current / stats.max) * 100;
  const isLimitReached = stats.current >= stats.max;

  return (
    <div className="mt-2">
      <div className="flex justify-between text-xs mb-1">
        <span className="text-gray-600">{label || feature}</span>
        <span className={isLimitReached ? 'text-red-600 font-semibold' : 'text-gray-600'}>
          {stats.current}/{stats.max}
        </span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div
          className={`h-2 rounded-full transition-all ${
            percentage >= 80 ? 'bg-red-500' : percentage >= 50 ? 'bg-yellow-500' : 'bg-green-500'
          }`}
          style={{ width: `${Math.min(percentage, 100)}%` }}
        />
      </div>
    </div>
  );
};
