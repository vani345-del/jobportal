import React from 'react';
import { Shield } from 'lucide-react';
import type { SalaryFormData } from './types';

interface Step3Props {
    formData: SalaryFormData;
    setFormData: React.Dispatch<React.SetStateAction<SalaryFormData>>;
}

const SalaryStep3Confirm: React.FC<Step3Props> = ({ formData, setFormData }) => {
    const setPreference = (pref: 'total_value' | 'breakdown') => {
        setFormData(prev => ({ ...prev, displayPreference: pref }));
    };

    return (
        <div>
            <h2 className="text-lg font-bold text-gray-900 mb-2">Privacy & Display Preferences</h2>

            {/* Display Preference */}
            <div className="mb-6">
                <label className="block text-sm font-semibold text-gray-700 mb-4">Display Preference</label>
                <div className="space-y-3">
                    {/* Option 1 - Total Value */}
                    <label
                        className="flex items-center gap-3 cursor-pointer"
                        onClick={() => setPreference('total_value')}
                    >
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                            formData.displayPreference === 'total_value'
                                ? 'border-[#059669]'
                                : 'border-gray-300'
                        }`}>
                            {formData.displayPreference === 'total_value' && (
                                <div className="w-2.5 h-2.5 rounded-full bg-[#059669]"></div>
                            )}
                        </div>
                        <span className="text-sm text-gray-700">
                            Show as a total value (e.g., $110,000/year)
                        </span>
                    </label>

                    {/* Option 2 - Breakdown */}
                    <label
                        className="flex items-center gap-3 cursor-pointer"
                        onClick={() => setPreference('breakdown')}
                    >
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                            formData.displayPreference === 'breakdown'
                                ? 'border-[#059669]'
                                : 'border-gray-300'
                        }`}>
                            {formData.displayPreference === 'breakdown' && (
                                <div className="w-2.5 h-2.5 rounded-full bg-[#059669]"></div>
                            )}
                        </div>
                        <span className="text-sm text-gray-700">
                            Show as a total value (e.g., $110,000/year)
                        </span>
                    </label>
                </div>
            </div>

            {/* Privacy Statement */}
            <div className="p-5 bg-[#ECFDF5] rounded-xl">
                <div className="flex items-start gap-3">
                    <Shield className="text-[#059669] shrink-0 mt-0.5" size={18} />
                    <div>
                        <h3 className="text-sm font-bold text-[#059669] mb-1">Privacy Statement</h3>
                        <p className="text-sm text-[#059669]/80 leading-relaxed">
                            Your identity stays private. We only display aggregated pay insights — never personal information.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SalaryStep3Confirm;
