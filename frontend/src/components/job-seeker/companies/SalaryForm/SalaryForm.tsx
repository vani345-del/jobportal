import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, X } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { submitCompanySalary } from '../../../../store/slices/companiesSlice';
import Step1RoleDetails from './Step1RoleDetails';
import Step2Compensation from './Step2Compensation';
// import Step3Privacy from './Step3Privacy';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
dayjs.extend(utc);

interface SalaryFormProps {
    isOpen: boolean;
    onClose: () => void;
    companyName: string;
    companyLogo: string;
    companyId: number;
}

import type { SalaryFormData } from './types';

const SalaryForm: React.FC<SalaryFormProps> = ({ isOpen, onClose, companyName, companyLogo, companyId }) => {
    const [step, setStep] = useState(1);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [formData, setFormData] = useState<SalaryFormData>({
        jobTitle: '',
        designation: '',
        employmentStatus: 'Current',
        startDate: '',
        endDate: '',
        experienceYears: 0,
        companyExperience: 0,
        location: '',
        department: '',
        gender: '',
        employmentType: '',
        fixedAmount: '',
        fixedPeriod: 'Year',
        fixedCurrency: 'USD',
        variableAmount: '',
        variablePeriod: 'Year',
        variableCurrency: 'USD',
        additionalPay: [],
        salaryYear: '',
        isAnonymous: true,
        displayPreference: 'total_value',
        isConsent: false,
    });

    const dispatch = useDispatch<any>();

    if (!isOpen) return null;

    const handleNext = () => {
        if (step < 3) setStep(step + 1);
    };

    const handleBack = () => {
        if (step > 1) setStep(step - 1);
    };

    const calculateCompanyExperience = (start: string, end: string | null) => {
        if (!start) return 0;
        const startDate = dayjs.utc(start);
        const endDate = end ? dayjs.utc(end) : dayjs.utc();
        const totalMonths = endDate.diff(startDate, 'month');
        const years = Math.floor(totalMonths / 12);
        const months = totalMonths % 12;
        return parseFloat(`${years}.${months}`);
    };

    const handleSubmit = async () => {
        if (!formData.isConsent) return;
        setIsSubmitting(true);
        try {
            // Always use UTC ISO strings
            const startUTC = formData.startDate ? dayjs(formData.startDate).utc().toISOString() : null;
            const endUTC = formData.employmentStatus === 'Former' && formData.endDate ? dayjs(formData.endDate).utc().toISOString() : null;
            const isCurrent = formData.employmentStatus === 'Current';
            const companyExp = calculateCompanyExperience(formData.startDate, isCurrent ? null : formData.endDate);
            const payload = {
                job_title: formData.jobTitle,
                employment_type: formData.employmentStatus,
                working_period_start: startUTC,
                working_period_end: endUTC,
                is_current_employee: isCurrent,
                total_experience_years: formData.experienceYears,
                total_company_experience: companyExp,
                office_location: formData.location,
                department: formData.department,
                gender: formData.gender,
                fixed_amount: parseFloat(formData.fixedAmount) || 0,
                fixed_period: formData.fixedPeriod,
                fixed_currency: formData.fixedCurrency,
                variable_amount: parseFloat(formData.variableAmount) || 0,
                variable_period: formData.variablePeriod,
                variable_currency: formData.variableCurrency,
                additional_pay: formData.additionalPay.map(p => ({ type: p.type, amount: parseFloat(p.amount) || 0 })),
                is_anonymous: formData.isAnonymous,
                display_preference: formData.displayPreference === 'total_value' ? 1 : 2,
                total_annual_comp: 0,
                status: 'published',
                is_consent: formData.isConsent,
            };
            await dispatch(submitCompanySalary({ companyId, salaryData: payload })).unwrap();
            onClose();
        } catch (error) {
            console.error('Failed to submit salary:', error);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto"
            >
                <div className="bg-panda-form w-full max-w-2xl rounded-3xl shadow-2xl relative flex flex-col max-h-[90vh]">

                    <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-panda-form rounded-t-3xl">
                        <div className="flex items-center gap-3">
                            <span className="text-xl font-bold text-gray-900">Add Salary</span>
                        </div>
                        <button onClick={onClose} className="hover:bg-gray-100 p-2 rounded-full transition-colors">
                            <X size={20} className="text-gray-500" />
                        </button>
                    </div>

                    {/* Segmented Progress Bar */}
                    <div className="px-8 pt-6 pb-2">
                        <div className="flex items-center gap-2">
                            {[1, 2, 3].map((s) => (
                                <div key={s} className="flex-1 h-2 rounded-full bg-gray-100 overflow-hidden">
                                    <div
                                        className={`h-full transition-all duration-500 ease-out ${s <= step ? 'bg-panda-green' : 'bg-transparent'
                                            }`}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Content */}
                    <div className="p-8 overflow-y-auto custom-scrollbar flex-1">

                        {/* Company Info */}
                        <div className="flex items-center gap-3 mb-8 p-4 bg-white rounded-xl border border-gray-100 shadow-sm">
                            <div className="w-10 h-10 rounded-full border border-gray-100 p-1 bg-white">
                                <img src={companyLogo} alt={companyName} className="w-full h-full object-contain" />
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 font-bold uppercase tracking-wide">Adding Salary for</p>
                                <p className="text-lg font-bold text-gray-900 leading-tight">{companyName}</p>
                            </div>
                        </div>

                        {step === 1 && (
                            <Step1RoleDetails formData={formData} setFormData={setFormData} />
                        )}
                        {step === 2 && (
                            <Step2Compensation formData={formData} setFormData={setFormData} />
                        )}
                        {step === 3 && (
                            <div className="space-y-8">
                                {/* Anonymity Toggle */}
                                <div
                                    onClick={() => setFormData(prev => ({ ...prev, isAnonymous: !prev.isAnonymous }))}
                                    className={`flex items-center gap-4 p-4 rounded-2xl border cursor-pointer transition-all ${formData.isAnonymous
                                        ? 'bg-green-50 border-green-200 shadow-green-100'
                                        : 'bg-white border-gray-200'
                                        }`}
                                >
                                    <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${formData.isAnonymous ? 'bg-panda-green text-white' : 'bg-gray-100 text-gray-400'
                                        }`}>
                                        {formData.isAnonymous ? '🙈' : '👁️'}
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

                                {/* Consent Checkbox */}
                                <div className="bg-white rounded-xl border border-gray-200 p-5">
                                    <h3 className="text-base font-bold text-gray-900 mb-3">Consent & Submit</h3>
                                    <label className="flex items-start gap-3 cursor-pointer group">
                                        <input
                                            type="checkbox"
                                            checked={formData.isConsent}
                                            onChange={e => setFormData(prev => ({ ...prev, isConsent: e.target.checked }))}
                                            className="mt-1 w-5 h-5 rounded border-gray-300 text-panda-green focus:ring-panda-green cursor-pointer"
                                        />
                                        <span className="text-sm text-gray-600 leading-relaxed">
                                            By submitting, you consent to your salary insights being publicly shared on Career in Fortune in accordance with our Community Guidelines.
                                        </span>
                                    </label>
                                </div>
                            </div>
                        )}

                    </div>

                    {/* Footer */}
                    <div className="p-6 border-t border-gray-100 bg-panda-form rounded-b-3xl flex justify-between items-center z-10">
                        {step > 1 ? (
                            <button
                                onClick={handleBack}
                                className="px-6 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-bold hover:bg-gray-50 transition-colors flex items-center gap-2"
                            >
                                <ChevronLeft size={18} /> Back
                            </button>
                        ) : (
                            <div></div>
                        )}

                        {step < 3 ? (
                            <button
                                onClick={handleNext}
                                className="px-8 py-2.5 rounded-xl bg-[#059669] text-white font-bold hover:bg-[#047857] shadow-lg shadow-green-100 transition-all"
                            >
                                Next Step
                            </button>
                        ) : (
                            <button
                                onClick={handleSubmit}
                                disabled={isSubmitting || !formData.isConsent}
                                className="px-8 py-2.5 rounded-xl bg-panda-green text-white font-bold hover:bg-[#047857] shadow-lg shadow-green-100 transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                {isSubmitting ? 'Submitting...' : 'Submit Salary'}
                            </button>
                        )}
                    </div>

                </div>
            </motion.div>
        </AnimatePresence>
    );
};

export default SalaryForm;
