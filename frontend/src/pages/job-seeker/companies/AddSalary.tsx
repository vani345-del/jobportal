import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ChevronLeft } from 'lucide-react';
import { submitCompanySalary, fetchCompanyDetails } from '../../../store/slices/companiesSlice';
import type { AppDispatch, RootState } from '../../../store';
import type { SalaryFormData } from '../../../components/job-seeker/companies/SalaryForm/types';
import SalaryStep1RoleDetails from '../../../components/job-seeker/companies/SalaryForm/SalaryStep1RoleDetails';
import SalaryStep2Compensation from '../../../components/job-seeker/companies/SalaryForm/SalaryStep2Compensation';
import SalaryStep3Confirm from '../../../components/job-seeker/companies/SalaryForm/SalaryStep3Confirm';
import { decodeId, encodeId } from '../../../utils/idEncoder';

const STEPS = [
    { number: 1, label: 'Roles Details' },
    { number: 2, label: 'Compensation' },
    { number: 3, label: 'confirm' },
];

const AddSalary: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const decodedCompanyId = decodeId(id);
    const numericCompanyId = decodedCompanyId ? parseInt(decodedCompanyId, 10) : NaN;
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { selectedCompany } = useSelector((state: RootState) => state.companies);

    const [step, setStep] = useState(1);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [formData, setFormData] = useState<SalaryFormData>({
        jobTitle: '',
        jobRoleId: null,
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
        isAnonymous: true,
        displayPreference: 'total_value',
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
        if (step < 3) setStep(step + 1);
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
        setIsSubmitting(true);
        try {
            const payload = {
                job_title: formData.jobTitle || formData.designation,
                job_role_id: formData.jobRoleId || null,
                employment_type: formData.employmentType,
                working_period_start: formData.startDate || null,
                working_period_end: formData.employmentStatus === 'Former' && formData.endDate ? formData.endDate : null,
                is_current_employee: formData.employmentStatus === 'Current',
                total_experience_years: formData.experienceYears,
                total_company_experience: formData.companyExperience || 0,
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
            };

            await dispatch(submitCompanySalary({ companyId, salaryData: payload })).unwrap();
            if (!resolvedCompanyId) {
                navigate('/companies');
                return;
            }
            navigate(`/companies/${encodeId(resolvedCompanyId)}`);
        } catch (error) {
            console.error('Failed to submit salary:', error);
        } finally {
            setIsSubmitting(false);
        }
    };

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
                    Share your salary, <span className="text-[#059669]">anonymously!</span>
                </h1>
            </div>

            {/* Stepper */}
            <div className="max-w-xl mx-auto px-4 mb-10">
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
                        <SalaryStep1RoleDetails
                            formData={formData}
                            setFormData={setFormData}
                            companyName={companyName}
                        />
                    )}
                    {step === 2 && (
                        <SalaryStep2Compensation
                            formData={formData}
                            setFormData={setFormData}
                        />
                    )}
                    {step === 3 && (
                        <SalaryStep3Confirm
                            formData={formData}
                            setFormData={setFormData}
                        />
                    )}

                    {/* Footer Buttons */}
                    <div className="flex justify-end items-center gap-3 mt-10 pt-6 border-t border-gray-100">
                        <button
                            onClick={step > 1 ? handleBack : handleCancel}
                            className="px-6 py-2.5 rounded-xl border border-gray-200 text-gray-500 font-semibold hover:bg-gray-50 transition-colors text-sm"
                        >
                            Cancel
                        </button>

                        {step < 3 ? (
                            <button
                                onClick={handleNext}
                                className="px-8 py-2.5 rounded-xl bg-[#059669] text-white font-semibold hover:bg-[#047857] transition-all text-sm"
                            >
                                Next
                            </button>
                        ) : (
                            <button
                                onClick={handleSubmit}
                                disabled={isSubmitting}
                                className="px-8 py-2.5 rounded-xl bg-[#059669] text-white font-semibold hover:bg-[#047857] transition-all text-sm disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                {isSubmitting ? 'Submitting...' : 'Confirm'}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AddSalary;
