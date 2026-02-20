import React from 'react';
import type { BenefitsFormData, BenefitValue } from './types';
import { BENEFITS_LIST, BENEFIT_CATEGORIES } from './types';

interface Step3Props {
    formData: BenefitsFormData;
    setFormData: React.Dispatch<React.SetStateAction<BenefitsFormData>>;
    companyName?: string;
}

const Step3BenefitsOffered: React.FC<Step3Props> = ({ formData, setFormData, companyName }) => {
    const handleBenefitToggle = (key: keyof BenefitsFormData, value: BenefitValue) => {
        setFormData(prev => ({
            ...prev,
            [key]: prev[key] === value ? null : value,
        }));
    };

    return (
        <div className="bg-panda-form rounded-2xl p-6">
            {/* Header */}
            <div className="mb-5">
                <h2 className="text-lg font-bold text-gray-900 mb-1">Office Perks</h2>
                {companyName && (
                    <p className="text-sm font-semibold text-gray-700 mb-2">Company Name</p>
                )}
                <p className="text-xs text-gray-500 leading-relaxed">
                    Indicate which of the following benefits were available to you. Select "Yes," "No," or "Not Sure" for at least 10 benefits.
                </p>
            </div>

            {/* Table Header */}
            <div className="flex items-center py-3 border-b border-gray-300/60 mb-1">
                <div className="flex-1 text-sm font-bold text-gray-800">Benefits</div>
                <div className="w-16 text-center text-sm font-bold text-gray-800">Yes</div>
                <div className="w-16 text-center text-sm font-bold text-gray-800">No</div>
                <div className="w-16 text-center text-sm font-bold text-gray-800 whitespace-nowrap">Not Sure</div>
            </div>

            {/* Benefits by Category */}
            {BENEFIT_CATEGORIES.map((category) => {
                const categoryBenefits = BENEFITS_LIST.filter(b => b.category === category);

                return (
                    <div key={category} className="mb-2">
                        {/* Category Header */}
                        <div className="py-3">
                            <h3 className="text-sm font-bold text-gray-900">{category}</h3>
                        </div>

                        {/* Benefits Rows */}
                        {categoryBenefits.map((benefit) => {
                            const currentValue = formData[benefit.key] as BenefitValue;
                            return (
                                <div
                                    key={benefit.key}
                                    className="flex items-center py-2.5"
                                >
                                    {/* Benefit Label */}
                                    <div className="flex-1 flex items-center gap-2">
                                        <span className="text-sm text-gray-700">{benefit.label}</span>
                                        <span className="text-sm">{benefit.emoji}</span>
                                    </div>

                                    {/* Yes Radio */}
                                    <div className="w-16 flex justify-center">
                                        <button
                                            type="button"
                                            onClick={() => handleBenefitToggle(benefit.key, 1)}
                                            className="w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all"
                                            style={{
                                                borderColor: currentValue === 1 ? '#059669' : '#d1d5db',
                                                backgroundColor: currentValue === 1 ? '#059669' : 'transparent',
                                            }}
                                        >
                                            {currentValue === 1 && (
                                                <div className="w-2 h-2 rounded-full bg-white" />
                                            )}
                                        </button>
                                    </div>

                                    {/* No Radio */}
                                    <div className="w-16 flex justify-center">
                                        <button
                                            type="button"
                                            onClick={() => handleBenefitToggle(benefit.key, 0)}
                                            className="w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all"
                                            style={{
                                                borderColor: currentValue === 0 ? '#059669' : '#d1d5db',
                                                backgroundColor: currentValue === 0 ? '#059669' : 'transparent',
                                            }}
                                        >
                                            {currentValue === 0 && (
                                                <div className="w-2 h-2 rounded-full bg-white" />
                                            )}
                                        </button>
                                    </div>

                                    {/* Not Sure Radio */}
                                    <div className="w-16 flex justify-center">
                                        <button
                                            type="button"
                                            onClick={() => handleBenefitToggle(benefit.key, 2)}
                                            className="w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all"
                                            style={{
                                                borderColor: currentValue === 2 ? '#059669' : '#d1d5db',
                                                backgroundColor: currentValue === 2 ? '#059669' : 'transparent',
                                            }}
                                        >
                                            {currentValue === 2 && (
                                                <div className="w-2 h-2 rounded-full bg-white" />
                                            )}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                );
            })}
        </div>
    );
};

export default Step3BenefitsOffered;
