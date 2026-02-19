import React from 'react';
import { Star } from 'lucide-react';
import type { BenefitsFormData } from './types';

interface Step2Props {
    formData: BenefitsFormData;
    setFormData: React.Dispatch<React.SetStateAction<BenefitsFormData>>;
}

const Step2BenefitsRating: React.FC<Step2Props> = ({ formData, setFormData }) => {
    const handleRating = (rating: number) => {
        setFormData(prev => ({ ...prev, overallBenefitsRating: rating }));
    };

    const handleChange = (field: keyof BenefitsFormData, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    return (
        <div className="space-y-8">
            <div>
                <h2 className="text-xl font-bold text-gray-900 mb-1">Benefits Rating</h2>
                <p className="text-sm text-gray-500">How would you rate the overall benefits at this company?</p>
            </div>

            {/* Star Rating */}
            <div>
                <label className="block text-sm font-bold text-gray-700 mb-3">Overall Benefits Rating *</label>
                <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                        <button
                            key={star}
                            type="button"
                            onClick={() => handleRating(star)}
                            className="transition-transform hover:scale-110 focus:outline-none"
                        >
                            <Star
                                size={36}
                                className={`transition-colors ${
                                    star <= formData.overallBenefitsRating
                                        ? 'text-yellow-400 fill-yellow-400'
                                        : 'text-gray-300'
                                }`}
                            />
                        </button>
                    ))}
                    {formData.overallBenefitsRating > 0 && (
                        <span className="ml-3 text-lg font-bold text-gray-700">
                            {formData.overallBenefitsRating}.0
                        </span>
                    )}
                </div>
                <div className="flex justify-between text-xs text-gray-400 mt-2 px-1">
                    <span>Poor</span>
                    <span>Average</span>
                    <span>Excellent</span>
                </div>
            </div>

            {/* Experience Text */}
            <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">
                    Share your experience (Optional)
                </label>
                <textarea
                    placeholder="Tell us about the benefits and perks you've experienced at this company. What stood out? What could be better?"
                    value={formData.experienceText}
                    onChange={(e) => handleChange('experienceText', e.target.value)}
                    rows={5}
                    className="w-full px-4 py-3 bg-white rounded-xl border border-gray-200 outline-none focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all font-medium resize-none"
                />
                <p className="text-xs text-gray-400 mt-1 text-right">
                    {formData.experienceText.length}/500
                </p>
            </div>
        </div>
    );
};

export default Step2BenefitsRating;
