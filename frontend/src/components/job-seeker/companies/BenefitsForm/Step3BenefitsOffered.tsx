import React from 'react';
import { Check, X, HelpCircle } from 'lucide-react';
import type { BenefitsFormData, BenefitValue } from './types';
import { BENEFITS_LIST, BENEFIT_CATEGORIES } from './types';

interface Step3Props {
    formData: BenefitsFormData;
    setFormData: React.Dispatch<React.SetStateAction<BenefitsFormData>>;
}

const Step3BenefitsOffered: React.FC<Step3Props> = ({ formData, setFormData }) => {
    const handleBenefitToggle = (key: keyof BenefitsFormData, value: BenefitValue) => {
        setFormData(prev => ({
            ...prev,
            [key]: prev[key] === value ? null : value,
        }));
    };

    const selectedCount = BENEFITS_LIST.filter(b => formData[b.key] === 1).length;

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-xl font-bold text-gray-900 mb-1">Benefits Offered</h2>
                <p className="text-sm text-gray-500">
                    Select the benefits offered at this company.
                    <span className="ml-2 font-bold text-[#059669]">{selectedCount} / {BENEFITS_LIST.length} selected</span>
                </p>
            </div>

            {BENEFIT_CATEGORIES.map((category) => {
                const categoryBenefits = BENEFITS_LIST.filter(b => b.category === category);

                return (
                    <div key={category}>
                        <h3 className="text-sm font-bold text-gray-600 uppercase tracking-wide mb-3 flex items-center gap-2">
                            <div className="w-1.5 h-1.5 rounded-full bg-[#059669]" />
                            {category}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {categoryBenefits.map((benefit) => {
                                const currentValue = formData[benefit.key] as BenefitValue;
                                return (
                                    <div
                                        key={benefit.key}
                                        className={`rounded-xl border p-3 transition-all ${
                                            currentValue === 1
                                                ? 'border-[#059669] bg-green-50/60'
                                                : currentValue === 0
                                                ? 'border-red-200 bg-red-50/40'
                                                : currentValue === 2
                                                ? 'border-yellow-200 bg-yellow-50/40'
                                                : 'border-gray-200 bg-white'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <span className="text-lg">{benefit.emoji}</span>
                                                <span className="text-sm font-medium text-gray-800">{benefit.label}</span>
                                            </div>
                                            <div className="flex items-center gap-1">
                                                {/* Yes */}
                                                <button
                                                    type="button"
                                                    onClick={() => handleBenefitToggle(benefit.key, 1)}
                                                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                                                        currentValue === 1
                                                            ? 'bg-[#059669] text-white shadow-sm'
                                                            : 'bg-gray-100 text-gray-400 hover:bg-green-100 hover:text-green-600'
                                                    }`}
                                                    title="Yes"
                                                >
                                                    <Check size={16} />
                                                </button>
                                                {/* No */}
                                                <button
                                                    type="button"
                                                    onClick={() => handleBenefitToggle(benefit.key, 0)}
                                                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                                                        currentValue === 0
                                                            ? 'bg-red-500 text-white shadow-sm'
                                                            : 'bg-gray-100 text-gray-400 hover:bg-red-100 hover:text-red-600'
                                                    }`}
                                                    title="No"
                                                >
                                                    <X size={16} />
                                                </button>
                                                {/* Not Sure */}
                                                <button
                                                    type="button"
                                                    onClick={() => handleBenefitToggle(benefit.key, 2)}
                                                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                                                        currentValue === 2
                                                            ? 'bg-yellow-500 text-white shadow-sm'
                                                            : 'bg-gray-100 text-gray-400 hover:bg-yellow-100 hover:text-yellow-600'
                                                    }`}
                                                    title="Not Sure"
                                                >
                                                    <HelpCircle size={16} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                );
            })}

            <div className="flex items-center gap-2 text-xs text-gray-400 pt-2">
                <div className="flex items-center gap-1"><div className="w-3 h-3 rounded bg-[#059669]" /> Yes</div>
                <div className="flex items-center gap-1"><div className="w-3 h-3 rounded bg-red-500" /> No</div>
                <div className="flex items-center gap-1"><div className="w-3 h-3 rounded bg-yellow-500" /> Not Sure</div>
            </div>
        </div>
    );
};

export default Step3BenefitsOffered;
