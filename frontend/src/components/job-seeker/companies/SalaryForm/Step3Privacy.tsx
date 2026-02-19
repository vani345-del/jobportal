import React from 'react';
import { Shield, Eye, EyeOff, Layout } from 'lucide-react';
import type { SalaryFormData } from './types';

interface Step3Props {
    formData: SalaryFormData;
    setFormData: React.Dispatch<React.SetStateAction<SalaryFormData>>;
}

const Step3Privacy: React.FC<Step3Props> = ({ formData, setFormData }) => {

    const togglePrivacy = () => {
        setFormData(prev => ({ ...prev, isAnonymous: !prev.isAnonymous }));
    };

    const setPreference = (pref: 'total_value' | 'breakdown') => {
        setFormData(prev => ({ ...prev, displayPreference: pref }));
    };

    const handleConsent = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData(prev => ({ ...prev, isConsent: e.target.checked }));
    };

    return (
        <div className="space-y-8">
            <h2 className="text-xl font-bold text-gray-900 mb-2">Privacy & Display</h2>

            {/* Anonymity Toggle */}
            <div
                onClick={togglePrivacy}
                className={`flex items-center gap-4 p-4 rounded-2xl border cursor-pointer transition-all ${formData.isAnonymous
                    ? 'bg-green-50 border-green-200 shadow-green-100'
                    : 'bg-white border-gray-200'
                    }`}
            >
                <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${formData.isAnonymous ? 'bg-panda-green text-white' : 'bg-gray-100 text-gray-400'
                    }`}>
                    {formData.isAnonymous ? <EyeOff size={24} /> : <Eye size={24} />}
                </div>
                <div className="flex-1">
                    <p className="font-bold text-gray-900">Post Anonymously</p>
                    <p className="text-sm text-gray-500">Your profile details will be hidden from public view.</p>
                </div>
                <div className={`w-12 h-6 rounded-full relative transition-colors ${formData.isAnonymous ? 'bg-panda-green' : 'bg-gray-300'
                    }`}>
                    <div className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${formData.isAnonymous ? 'left-7' : 'left-1'
                        }`} />
                </div>
            </div>

            {/* Display Preference */}
            <div>
                <label className="block text-sm font-bold text-gray-700 mb-3">Display Preference</label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div
                        onClick={() => setPreference('total_value')}
                        className={`p-4 rounded-xl border flex flex-col items-center text-center cursor-pointer transition-all hover:bg-gray-50 ${formData.displayPreference === 'total_value'
                            ? 'border-panda-green ring-1 ring-panda-green bg-green-50/50'
                            : 'border-gray-200'
                            }`}
                    >
                        <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center text-panda-green mb-3">
                            <DollarSignIcon />
                        </div>
                        <p className="font-bold text-gray-900">Total Value Only</p>
                        <p className="text-xs text-gray-500 mt-1">Show only the total annual compensation</p>
                    </div>

                    <div
                        onClick={() => setPreference('breakdown')}
                        className={`p-4 rounded-xl border flex flex-col items-center text-center cursor-pointer transition-all hover:bg-gray-50 ${formData.displayPreference === 'breakdown'
                            ? 'border-panda-green ring-1 ring-panda-green bg-green-50/50'
                            : 'border-gray-200'
                            }`}
                    >
                        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 mb-3">
                            <Layout size={20} />
                        </div>
                        <p className="font-bold text-gray-900">Full Breakdown</p>
                        <p className="text-xs text-gray-500 mt-1">Show base, variable, and additional pay details</p>
                    </div>
                </div>
            </div>

            <div className="p-4 bg-gray-50 rounded-xl flex items-start gap-3">
                <Shield className="text-gray-400 shrink-0 mt-0.5" size={18} />
                <p className="text-xs text-gray-500">
                    Your salary information helps the community transparently. We ensure your data is aggregated and anonymized where possible.
                </p>
            </div>

            {/* Consent Checkbox */}
            <div className="bg-white rounded-xl border border-gray-200 p-5">
                <h3 className="text-base font-bold text-gray-900 mb-3">Consent & Submit</h3>
                <label className="flex items-start gap-3 cursor-pointer group">
                    <input
                        type="checkbox"
                        checked={formData.isConsent}
                        onChange={handleConsent}
                        className="mt-1 w-5 h-5 rounded border-gray-300 text-[#059669] focus:ring-[#059669] cursor-pointer"
                    />
                    <span className="text-sm text-gray-600 leading-relaxed">
                        By submitting, you consent to your salary insights being publicly shared on Career in Fortune in accordance with our Community Guidelines.
                    </span>
                </label>
            </div>

        </div>
    );
};

const DollarSignIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" x2="12" y1="2" y2="22" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>
);

export default Step3Privacy;
