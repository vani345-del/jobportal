import React from 'react';

interface CompletenessIndicatorProps {
    /** The completeness percentage (0-100) */
    percentage: number;
}

/**
 * Get the color based on the completeness percentage.
 * - Red for low (0-39%)
 * - Yellow for medium (40-69%)
 * - Green for high (70-100%)
 */
const getProgressColor = (percentage: number): string => {
    if (percentage < 40) {
        return '#ef4444'; // Red
    } else if (percentage < 70) {
        return '#f59e0b'; // Yellow/Amber
    }
    return '#22c55e'; // Green
};

/**
 * Get the background color (lighter version) based on the completeness percentage.
 */
const getProgressBackgroundColor = (percentage: number): string => {
    if (percentage < 40) {
        return '#fee2e2'; // Light red
    } else if (percentage < 70) {
        return '#fef3c7'; // Light yellow
    }
    return '#dcfce7'; // Light green
};

/**
 * CompletenessIndicator Component
 * 
 * Displays the current completeness percentage of the resume with a visual progress bar.
 * Uses color coding to indicate completion level:
 * - Red: 0-39% (low)
 * - Yellow: 40-69% (medium)
 * - Green: 70-100% (high)
 * 
 * Requirements: 8.4
 */
const CompletenessIndicator: React.FC<CompletenessIndicatorProps> = ({ percentage }) => {
    // Clamp percentage between 0 and 100
    const clampedPercentage = Math.max(0, Math.min(100, Math.round(percentage)));
    const progressColor = getProgressColor(clampedPercentage);
    const backgroundColor = getProgressBackgroundColor(clampedPercentage);

    return (
        <div
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px 16px',
                backgroundColor: 'white',
                borderRadius: '8px',
                border: '1px solid #e5e7eb',
            }}
            role="progressbar"
            aria-valuenow={clampedPercentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Resume completeness: ${clampedPercentage}%`}
        >
            {/* Label */}
            <span
                style={{
                    fontSize: '14px',
                    fontWeight: 500,
                    color: '#374151',
                    whiteSpace: 'nowrap',
                }}
            >
                Completeness
            </span>

            {/* Progress bar container */}
            <div
                style={{
                    flex: 1,
                    height: '8px',
                    backgroundColor: backgroundColor,
                    borderRadius: '4px',
                    overflow: 'hidden',
                    minWidth: '100px',
                }}
            >
                {/* Progress bar fill */}
                <div
                    style={{
                        width: `${clampedPercentage}%`,
                        height: '100%',
                        backgroundColor: progressColor,
                        borderRadius: '4px',
                        transition: 'width 0.3s ease, background-color 0.3s ease',
                    }}
                />
            </div>

            {/* Percentage text */}
            <span
                style={{
                    fontSize: '14px',
                    fontWeight: 600,
                    color: progressColor,
                    minWidth: '40px',
                    textAlign: 'right',
                }}
            >
                {clampedPercentage}%
            </span>
        </div>
    );
};

export default CompletenessIndicator;
