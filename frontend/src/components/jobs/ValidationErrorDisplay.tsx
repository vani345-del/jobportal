/**
 * ValidationErrorDisplay Component
 * 
 * Displays validation errors from Redux state with field-specific messages
 * and appropriate visual indicators.
 */

import { AlertCircle } from 'lucide-react';
import type { ValidationError } from '../../store/slices/jobsSlice';

interface ValidationErrorDisplayProps {
    errors: ValidationError[];
}

export default function ValidationErrorDisplay({ errors }: ValidationErrorDisplayProps) {
    if (!errors || errors.length === 0) {
        return null;
    }

    return (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                    <h4 className="text-sm font-semibold text-red-800 mb-2">
                        Please fix the following errors:
                    </h4>
                    <ul className="space-y-1">
                        {errors.map((error, index) => (
                            <li key={index} className="text-sm text-red-700">
                                <span className="font-medium">{error.field}:</span> {error.message}
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </div>
    );
}
