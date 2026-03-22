import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ChevronLeft } from 'lucide-react';
import { submitCompanyBenefits, fetchCompanyBenefits, fetchCompanyDetails } from '../../../store/slices/companiesSlice';
import { useToast } from '../../../context/ToastContext';
import type { AppDispatch, RootState } from '../../../store';
import type { BenefitsFormData } from '../../../components/job-seeker/companies/BenefitsForm/types';
import Step1RoleDetails from '../../../components/job-seeker/companies/BenefitsForm/Step1RoleDetails';
import Step2BenefitsRating from '../../../components/job-seeker/companies/BenefitsForm/Step2BenefitsRating';
import Step3BenefitsOffered from '../../../components/job-seeker/companies/BenefitsForm/Step3BenefitsOffered';
import Step4Confirm from '../../../components/job-seeker/companies/BenefitsForm/Step4Confirm';
import { decodeId, encodeId } from '../../../utils/idEncoder';

const STEPS = [
    { number: 1, label: 'Roles Details' },
    { number: 2, label: 'Benefits Rating' },
    { number: 3, label: 'Benefits Offered' },
    { number: 4, label: 'Confirm' },
];

const AddBenefits: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const decodedCompanyId = decodeId(id);
    const numericCompanyId = decodedCompanyId ? parseInt(decodedCompanyId, 10) : NaN;
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { showToast } = useToast();
    const { selectedCompany } = useSelector((state: RootState) => state.companies);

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

    useEffect(() => {
        if (!Number.isFinite(numericCompanyId) || numericCompanyId <= 0) {
            navigate('/companies', { replace: true });
            return;
        }

    }, [numericCompanyId, navigate]);

    useEffect(() => {
        if (Number.isFinite(numericCompanyId) && numericCompanyId > 0 && !selectedCompany) {
            dispatch(fetchCompanyDetails({ companyId: numericCompanyId }));
        }
    }, [numericCompanyId, selectedCompany, dispatch]);

    const companyName = selectedCompany?.company_name || '';
    const companyId = selectedCompany?.id || 0;
    const resolvedCompanyId = companyId || (Number.isFinite(numericCompanyId) ? numericCompanyId : 0);

    const handleNext = () => {
        if (step < 4) setStep(step + 1);
    };

    const handleBack = () => {
        if (step > 1) setStep(step - 1);
    };

    const handleCancel = () => {
        if (!resolvedCompanyId) {
            navigate('/companies');
            return;
        }
        navigate(`/companies/${encodeId(resolvedCompanyId)}`);
    };

    const handleSubmit = async () => {
        if (!formData.isConsent) return;
        setIsSubmitting(true);
        try {
            const payload = {
                company_id: companyId,
                job_role_id: formData.jobRoleId,
                department: formData.department || null,
                office_location: formData.officeLocation || null,
                total_experience_years: formData.totalExperienceYears || null,
                gender: formData.gender || null,
                employment_type: formData.employmentType || null,
                is_current_employee: formData.currentlyWorking,
                working_period_start: formData.startDate ? new Date(formData.startDate).toISOString() : null,
                working_period_end: !formData.currentlyWorking && formData.endDate ? new Date(formData.endDate).toISOString() : null,
                total_company_experience: formData.totalCompanyExperience || null,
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
            dispatch(fetchCompanyBenefits(companyId));
            showToast('Benefits review submitted successfully!', 'success');
            if (!resolvedCompanyId) {
                navigate('/companies');
                return;
            }
            navigate(`/companies/${encodeId(resolvedCompanyId)}`);
        } catch (error) {
            console.error('Failed to submit benefits review:', error);
            showToast('Failed to submit benefits review. Please try again.', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const canSubmit = formData.isConsent && formData.jobRoleId && formData.overallBenefitsRating > 0;

    return (
        <div className="min-h-screen bg-panda-beige">
            {/* Top Bar - Back link */}
            <div className="max-w-3xl mx-auto px-4 pt-6">
                <button
                    onClick={handleCancel}
                    className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 transition-colors font-medium"
                >
                    <ChevronLeft size={16} />
                    <span>Back to {companyName || 'Company'}</span>
                </button>
            </div>

            {/* Heading */}
            <div className="text-center mt-6 mb-8">
                <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
                    Highlight Your company <span className="text-[#059669]">perks!</span>
                </h1>
            </div>

            {/* Stepper */}
            <div className="max-w-2xl mx-auto px-4 mb-10">
                <div className="flex items-center justify-between relative">
                    {/* Dashed line behind circles */}
                    <div className="absolute top-5 left-0 right-0 flex items-center px-6">
                        <div className="w-full border-t-2 border-dashed border-[#059669]"></div>
                    </div>

                    {STEPS.map((s) => (
                        <div key={s.number} className="flex flex-col items-center relative z-10">
                            <div
                                className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-all ${step >= s.number
                                    ? 'bg-[#059669] text-white'
                                    : 'bg-white text-gray-400 border-2 border-gray-200'
                                    }`}
                            >
                                {s.number}
                            </div>
                            <span
                                className={`mt-2 text-xs font-medium ${step >= s.number ? 'text-[#059669]' : 'text-gray-400'
                                    }`}
                            >
                                {s.label}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Form Card */}
            <div className="max-w-3xl mx-auto px-4 pb-12">
                <div className="bg-panda-form rounded-2xl shadow-sm border border-gray-100 p-6 md:p-10">
                    {/* Step Content */}
                    {step === 1 && (
                        <Step1RoleDetails
                            formData={formData}
                            setFormData={setFormData}
                            companyName={companyName}
                        />
                    )}
                    {step === 2 && (
                        <Step2BenefitsRating
                            formData={formData}
                            setFormData={setFormData}
                        />
                    )}
                    {step === 3 && (
                        <Step3BenefitsOffered
                            formData={formData}
                            setFormData={setFormData}
                        />
                    )}
                    {step === 4 && (
                        <Step4Confirm
                            formData={formData}
                            setFormData={setFormData}
                            companyName={companyName}
                        />
                    )}

                    {/* Footer Buttons */}
                    <div className="flex justify-end items-center gap-3 mt-10 pt-6 border-t border-gray-100">
                        <button
                            onClick={step > 1 ? handleBack : handleCancel}
                            className="px-6 py-2.5 rounded-xl border border-gray-200 text-gray-500 font-semibold hover:bg-gray-50 transition-colors text-sm"
                        >
                            {step > 1 ? 'Back' : 'Cancel'}
                        </button>

                        {step < 4 ? (
                            <button
                                onClick={handleNext}
                                className="px-8 py-2.5 rounded-xl bg-[#059669] text-white font-semibold hover:bg-[#047857] transition-all text-sm"
                            >
                                Next
                            </button>
                        ) : (
                            <button
                                onClick={handleSubmit}
                                disabled={isSubmitting || !canSubmit}
                                className="px-8 py-2.5 rounded-xl bg-[#059669] text-white font-semibold hover:bg-[#047857] transition-all text-sm disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                {isSubmitting ? 'Submitting...' : 'Submit'}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AddBenefits;
