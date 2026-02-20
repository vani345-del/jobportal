import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ArrowLeft } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { submitCompanyBenefits, fetchCompanyBenefits } from '../../../../store/slices/companiesSlice';
import { useToast } from '../../../../context/ToastContext';
import Step1RoleDetails from './Step1RoleDetails';
import Step2BenefitsRating from './Step2BenefitsRating';
import Step3BenefitsOffered from './Step3BenefitsOffered';
import Step4Confirm from './Step4Confirm';
import type { BenefitsFormData } from './types';

interface BenefitsFormProps {
    isOpen: boolean;
    onClose: () => void;
    companyName: string;
    companyLogo: string;
    companyId: number;
}

const STEPS = [
    { number: 1, label: 'Roles Details' },
    { number: 2, label: 'Benefits Rating' },
    { number: 3, label: 'Benefits Offered' },
    { number: 4, label: 'Confirm' },
];

const BenefitsForm: React.FC<BenefitsFormProps> = ({ isOpen, onClose, companyName, companyLogo: _companyLogo, companyId }) => {
    const [step, setStep] = useState(1);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [formData, setFormData] = useState<BenefitsFormData>({
        // Step 1
        jobTitle: '',
        jobRoleId: null,
        designation: '',
        department: '',
        officeLocation: '',
        totalExperienceYears: 0,
        totalCompanyExperience: 0,
        gender: '',
        employmentType: '',
        currentlyWorking: true,
        startDate: '',
        endDate: '',
        // Step 2
        overallBenefitsRating: 0,
        experienceText: '',
        // Step 3
        benChildCareFacility: null,
        benOfficeCabShuttle: null,
        benCafeteria: null,
        benFestivalGifts: null,
        benOfficeGym: null,
        benPerformanceBonus: null,
        benMobileBillReimb: null,
        benAnnualHealthCheck: null,
        benLifeInsurance: null,
        benHealthInsurance: null,
        benGymMembership: null,
        benInternationalOnsite: null,
        benSoftskillTraining: null,
        benRewardsRecognition: null,
        benProfDegreeAssist: null,
        // Step 4
        isAnonymous: true,
        isConsent: false,
    });

    const dispatch = useDispatch<any>();
    const { showToast } = useToast();

    if (!isOpen) return null;

    const handleNext = () => {
        if (step < 4) setStep(step + 1);
    };

    const handleBack = () => {
        if (step > 1) setStep(step - 1);
    };

    const handleSubmit = async () => {
        if (!formData.isConsent) return;
        setIsSubmitting(true);
        try {
            const payload = {
                company_id: companyId,
                job_title: formData.jobTitle,
                department: formData.department || null,
                office_location: formData.officeLocation || null,
                total_experience_years: formData.totalExperienceYears || null,
                total_company_experience: formData.totalCompanyExperience || null,
                gender: formData.gender || null,
                employment_type: formData.employmentType || null,
                is_current_employee: formData.currentlyWorking,
                overall_benefits_rating: formData.overallBenefitsRating,
                experience_text: formData.experienceText || null,
                is_anonymous: formData.isAnonymous,
                ben_child_care_facility: formData.benChildCareFacility,
                ben_office_cab_shuttle: formData.benOfficeCabShuttle,
                ben_cafeteria: formData.benCafeteria,
                ben_festival_gifts: formData.benFestivalGifts,
                ben_office_gym: formData.benOfficeGym,
                ben_performance_bonus: formData.benPerformanceBonus,
                ben_mobile_bill_reimb: formData.benMobileBillReimb,
                ben_annual_health_check: formData.benAnnualHealthCheck,
                ben_life_insurance: formData.benLifeInsurance,
                ben_health_insurance: formData.benHealthInsurance,
                ben_gym_membership: formData.benGymMembership,
                ben_international_onsite: formData.benInternationalOnsite,
                ben_softskill_training: formData.benSoftskillTraining,
                ben_rewards_recognition: formData.benRewardsRecognition,
                ben_prof_degree_assist: formData.benProfDegreeAssist,
                is_consent: formData.isConsent,
            };

            await dispatch(submitCompanyBenefits({ companyId, benefitsData: payload })).unwrap();
            // Refresh benefits list after submission
            dispatch(fetchCompanyBenefits(companyId));
            showToast('Benefits review submitted successfully!', 'success');
            onClose();
        } catch (error) {
            console.error('Failed to submit benefits review:', error);
            showToast('Failed to submit benefits review. Please try again.', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const canSubmit = formData.isConsent && formData.jobTitle && formData.overallBenefitsRating > 0;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto"
            >
                <div className="bg-panda-form w-full max-w-2xl rounded-3xl shadow-2xl relative flex flex-col max-h-[90vh]">

                    {/* Back to Company Link */}
                    <div className="px-6 pt-4">
                        <button
                            onClick={onClose}
                            className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 transition-colors"
                        >
                            <ArrowLeft size={14} />
                            <span>Back to {companyName}</span>
                        </button>
                    </div>

                    {/* Title */}
                    <div className="px-6 pt-3 pb-2 text-center">
                        <h1 className="text-xl font-bold text-gray-900 italic">Highlight Your company perks</h1>
                    </div>

                    {/* Step Indicator */}
                    <div className="px-6 pb-4">
                        <div className="flex items-center justify-center gap-0">
                            {STEPS.map((s, i) => (
                                <React.Fragment key={s.number}>
                                    <div className="flex flex-col items-center">
                                        <div
                                            className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all ${step >= s.number
                                                ? 'bg-[#059669] text-white'
                                                : 'bg-gray-200 text-gray-500'
                                                }`}
                                        >
                                            {s.number}
                                        </div>
                                        <span className="text-[10px] font-medium text-gray-500 mt-1 whitespace-nowrap">
                                            {s.label}
                                        </span>
                                    </div>
                                    {i < STEPS.length - 1 && (
                                        <div
                                            className={`flex-1 h-0.5 mx-2 mt-[-16px] transition-colors ${step > s.number ? 'bg-[#059669]' : 'bg-gray-200'
                                                }`}
                                            style={{ minWidth: '40px', borderStyle: 'dashed', borderWidth: '1px', borderColor: step > s.number ? '#059669' : '#d1d5db', height: 0 }}
                                        />
                                    )}
                                </React.Fragment>
                            ))}
                        </div>
                    </div>

                    {/* Content */}
                    <div className="px-6 pb-4 overflow-y-auto custom-scrollbar flex-1">
                        <div className="bg-panda-form rounded-2xl border border-gray-100 p-6 shadow-sm">
                            {step === 1 && (
                                <Step1RoleDetails formData={formData} setFormData={setFormData} companyName={companyName} />
                            )}
                            {step === 2 && (
                                <Step2BenefitsRating formData={formData} setFormData={setFormData} />
                            )}
                            {step === 3 && (
                                <Step3BenefitsOffered formData={formData} setFormData={setFormData} companyName={companyName} />
                            )}
                            {step === 4 && (
                                <Step4Confirm formData={formData} setFormData={setFormData} companyName={companyName} />
                            )}
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="bg-panda-form px-6 py-4 border-t border-gray-200/60 rounded-b-3xl flex justify-between items-center">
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

                        {step < 4 ? (
                            <button
                                onClick={handleNext}
                                className="px-8 py-2.5 rounded-xl bg-[#059669] text-white font-bold hover:bg-[#047857] shadow-lg shadow-green-100 transition-all"
                            >
                                Next
                            </button>
                        ) : (
                            <button
                                onClick={handleSubmit}
                                disabled={isSubmitting || !canSubmit}
                                className="px-8 py-2.5 rounded-xl bg-[#059669] text-white font-bold hover:bg-[#047857] shadow-lg shadow-green-100 transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                {isSubmitting ? 'Submitting...' : 'Submit'}
                            </button>
                        )}
                    </div>
                </div>
            </motion.div>
        </AnimatePresence>
    );
};

export default BenefitsForm;
