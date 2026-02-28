import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
    selectCurrentStep,
    selectSelectedTemplateId,
    selectSelectedResumeId,
    selectJobDetails,
    setStep,
    type WizardStep,
} from '../../../../store/slices/cover-letters/wizardSlice';

export const useWizardNavigation = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();

    const currentStep = useSelector(selectCurrentStep);
    const selectedTemplateId = useSelector(selectSelectedTemplateId);
    const selectedResumeId = useSelector(selectSelectedResumeId);
    const jobDetails = useSelector(selectJobDetails);

    const goToStep = (step: WizardStep) => {
        dispatch(setStep(step));

        // Navigate to the appropriate route
        switch (step) {
            case 'template':
                navigate('/cover-letters/templates');
                break;
            case 'resume':
                navigate('/cover-letters/resumes');
                break;
            case 'job-details':
                navigate('/cover-letters/job-details');
                break;
            case 'generating':
                navigate('/cover-letters/generating');
                break;
        }
    };

    const canProceed = (): boolean => {
        switch (currentStep) {
            case 'template':
                return selectedTemplateId !== null;
            case 'resume':
                return selectedResumeId !== null;
            case 'job-details':
                return (
                    jobDetails !== null &&
                    jobDetails.job_title.trim() !== '' &&
                    jobDetails.company_name.trim() !== '' &&
                    jobDetails.job_description.trim() !== ''
                );
            case 'generating':
                return false; // Can't proceed from generating step
            default:
                return false;
        }
    };

    return {
        currentStep,
        goToStep,
        canProceed,
    };
};
