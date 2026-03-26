import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

// Types
export interface JobDetails {
    job_title: string;
    company_name: string;
    job_description: string;
}

export type WizardStep = 'template' | 'resume' | 'job-details' | 'generating';
export type EntryPointSource = 'standalone' | 'context';

interface WizardState {
    currentStep: WizardStep;
    selectedTemplateId: number | null;
    selectedResumeId: number | null;
    jobDetails: JobDetails | null;
    entryPointSource: EntryPointSource | null;
    autoPopulatedJobDetails: JobDetails | null;
    contextTrackedJobId: number | null;
}

const STORAGE_KEY = 'cover-letter-wizard-state';
const EXPIRY_DURATION = 24 * 60 * 60 * 1000; // 24 hours

// Helper functions for localStorage
export const loadWizardState = (): WizardState | null => {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) return null;

        const { state, timestamp } = JSON.parse(stored);
        const now = Date.now();

        // Check if expired (24 hours)
        if (now - timestamp > EXPIRY_DURATION) {
            localStorage.removeItem(STORAGE_KEY);
            return null;
        }

        return state;
    } catch (error) {
        console.error('Failed to load wizard state:', error);
        return null;
    }
};

export const saveWizardState = (state: WizardState): void => {
    try {
        const data = {
            state,
            timestamp: Date.now(),
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
        console.error('Failed to save wizard state:', error);
    }
};

export const clearWizardState = (): void => {
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
        console.error('Failed to clear wizard state:', error);
    }
};

const initialState: WizardState = loadWizardState() || {
    currentStep: 'template',
    selectedTemplateId: null,
    selectedResumeId: null,
    jobDetails: null,
    entryPointSource: null,
    autoPopulatedJobDetails: null,
    contextTrackedJobId: null,
};

console.log('🔧 Wizard slice initialized with state:', initialState);

const wizardSlice = createSlice({
    name: 'wizard',
    initialState,
    reducers: {
        setStep: (state, action: PayloadAction<WizardStep>) => {
            state.currentStep = action.payload;
            saveWizardState(state);
        },
        selectTemplate: (state, action: PayloadAction<number>) => {
            state.selectedTemplateId = action.payload;
            state.currentStep = 'resume';
            saveWizardState(state);
        },
        selectResume: (state, action: PayloadAction<number>) => {
            state.selectedResumeId = action.payload;
            state.currentStep = 'job-details';
            saveWizardState(state);
        },
        setJobDetails: (state, action: PayloadAction<JobDetails>) => {
            state.jobDetails = action.payload;
            state.currentStep = 'generating';
            saveWizardState(state);
        },
        setEntryPointSource: (state, action: PayloadAction<EntryPointSource>) => {
            state.entryPointSource = action.payload;
            saveWizardState(state);
        },
        setAutoPopulatedJobDetails: (state, action: PayloadAction<JobDetails | null>) => {
            console.log('📝 setAutoPopulatedJobDetails action:', action.payload);
            state.autoPopulatedJobDetails = action.payload;
            saveWizardState(state);
            console.log('💾 Wizard state saved to localStorage:', state);
        },
        setContextTrackedJobId: (state, action: PayloadAction<number | null>) => {
            state.contextTrackedJobId = action.payload;
            saveWizardState(state);
        },
        updateJobDetails: (state, action: PayloadAction<JobDetails>) => {
            state.jobDetails = action.payload;
            saveWizardState(state);
        },
        resetWizard: (state) => {
            state.currentStep = 'template';
            state.selectedTemplateId = null;
            state.selectedResumeId = null;
            state.jobDetails = null;
            state.entryPointSource = null;
            state.autoPopulatedJobDetails = null;
            state.contextTrackedJobId = null;
            clearWizardState();
        },
    },
});

export const { setStep, selectTemplate, selectResume, setJobDetails, setEntryPointSource, setAutoPopulatedJobDetails, setContextTrackedJobId, updateJobDetails, resetWizard } =
    wizardSlice.actions;

// Selectors
export const selectCurrentStep = (state: { wizard: WizardState }) => state.wizard.currentStep;
export const selectSelectedTemplateId = (state: { wizard: WizardState }) =>
    state.wizard.selectedTemplateId;
export const selectSelectedResumeId = (state: { wizard: WizardState }) =>
    state.wizard.selectedResumeId;
export const selectJobDetails = (state: { wizard: WizardState }) => state.wizard.jobDetails;
export const selectEntryPointSource = (state: { wizard: WizardState }) =>
    state.wizard.entryPointSource;
export const selectAutoPopulatedJobDetails = (state: { wizard: WizardState }) =>
    state.wizard.autoPopulatedJobDetails;
export const selectContextTrackedJobId = (state: { wizard: WizardState }) =>
    state.wizard.contextTrackedJobId;
export const selectWizardState = (state: { wizard: WizardState }) => state.wizard;

export default wizardSlice.reducer;
