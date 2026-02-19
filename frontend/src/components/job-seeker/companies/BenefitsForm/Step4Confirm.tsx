import React from 'react';
import { Star, MapPin, Shield, CheckCircle2 } from 'lucide-react';
import type { BenefitsFormData } from './types';
import { BENEFITS_LIST } from './types';

interface Step4Props {
    formData: BenefitsFormData;
    setFormData: React.Dispatch<React.SetStateAction<BenefitsFormData>>;
    companyName: string;
}

const Step4Confirm: React.FC<Step4Props> = ({ formData, setFormData, companyName }) => {
    const selectedBenefitsCount = BENEFITS_LIST.filter(b => formData[b.key] === 1).length;

    const handleChange = (field: keyof BenefitsFormData, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-xl font-bold text-gray-900 mb-1">Review & Submit</h2>
                <p className="text-sm text-gray-500">Please review your submission before submitting</p>
            </div>

            {/* Summary Card */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
                <h3 className="text-base font-bold text-gray-900">Summary</h3>

                <div className="grid grid-cols-2 gap-y-3 text-sm">
                    <div className="text-gray-500">Company:</div>
                    <div className="text-right font-medium text-gray-900">{companyName}</div>

                    <div className="text-gray-500">Job Title:</div>
                    <div className="text-right font-bold text-gray-900">{formData.designation || formData.jobTitle || '—'}</div>

                    <div className="text-gray-500">Location:</div>
                    <div className="text-right">
                        {formData.officeLocation ? (
                            <span className="inline-flex items-center gap-1 bg-orange-50 text-orange-700 px-2 py-0.5 rounded-full text-xs font-medium">
                                <MapPin size={12} /> {formData.officeLocation}
                            </span>
                        ) : '—'}
                    </div>

                    <div className="text-gray-500">Employment Status:</div>
                    <div className="text-right font-medium text-gray-900">
                        {formData.employmentType || '—'}
                    </div>

                    <div className="text-gray-500">Overall Rating:</div>
                    <div className="text-right flex items-center justify-end gap-2">
                        <span className="font-bold text-gray-900">{formData.overallBenefitsRating}.0</span>
                        <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                    key={star}
                                    size={16}
                                    className={
                                        star <= formData.overallBenefitsRating
                                            ? 'text-yellow-400 fill-yellow-400'
                                            : 'text-gray-300'
                                    }
                                />
                            ))}
                        </div>
                    </div>

                    <div className="text-gray-500">Benefits Selected:</div>
                    <div className="text-right font-medium text-gray-900">
                        {selectedBenefitsCount} / {BENEFITS_LIST.length}
                    </div>
                </div>
            </div>

            {/* Consent Checkbox */}
            <div className="bg-white rounded-xl border border-gray-200 p-5">
                <h3 className="text-base font-bold text-gray-900 mb-3">Consent & Submit</h3>
                <label className="flex items-start gap-3 cursor-pointer group">
                    <input
                        type="checkbox"
                        checked={formData.isConsent}
                        onChange={(e) => handleChange('isConsent', e.target.checked)}
                        className="mt-1 w-5 h-5 rounded border-gray-300 text-[#059669] focus:ring-[#059669] cursor-pointer"
                    />
                    <span className="text-sm text-gray-600 leading-relaxed">
                        By submitting, you consent to your benefit insights being publicly shared on Career in Fortune in accordance with our Community Guidelines.
                    </span>
                </label>
            </div>

            {/* Thank You Message */}
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-start gap-3">
                <CheckCircle2 className="text-[#059669] shrink-0 mt-0.5" size={20} />
                <p className="text-sm text-[#047857]">
                    Thank you for sharing your insights! Your contribution helps others understand what it's really like to work at this company.
                </p>
            </div>

            {/* Anonymous Toggle */}
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                <div className="flex items-center gap-3">
                    <Shield className="text-gray-400" size={18} />
                    <div>
                        <p className="text-sm font-bold text-gray-700">Post Anonymously</p>
                        <p className="text-xs text-gray-500">Your identity will be hidden</p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => handleChange('isAnonymous', !formData.isAnonymous)}
                    className={`w-12 h-6 rounded-full relative transition-colors ${formData.isAnonymous ? 'bg-[#059669]' : 'bg-gray-300'
                        }`}
                >
                    <div
                        className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${formData.isAnonymous ? 'left-7' : 'left-1'
                            }`}
                    />
                </button>
            </div>
        </div>
    );
};

export default Step4Confirm;
