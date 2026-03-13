import { configureStore } from '@reduxjs/toolkit';
import userReducer from './slices/profile/userSlice';
import experienceReducer from './slices/profile/experienceSlice';
import projectReducer from './slices/profile/projectSlice';
import educationReducer from './slices/profile/educationSlice';
import certificationReducer from './slices/profile/certificationSlice';
import publicationReducer from './slices/profile/publicationSlice';
import companiesReducer from './slices/companiesSlice';
import jobsReducer from './slices/jobsSlice';
import myJobsReducer from './slices/myJobsSlice';
import {
    resumeTemplatesReducer,
    resumeEditorReducer,
    resumesReducer,
    jobOptimizerReducer,
} from './slices/resume-builder';
import coverLettersReducer from './slices/cover-letters/coverLettersSlice';
import coverLetterEditorReducer from './slices/cover-letters/editorSlice';
import coverLetterResumesReducer from './slices/cover-letters/resumesSlice';
import coverLetterTemplatesReducer from './slices/cover-letters/templatesSlice';
import wizardReducer from './slices/cover-letters/wizardSlice';
import jobMatchReducer from './slices/jobMatchSlice';
import billingReducer from './slices/billingSlice';
import referralReducer from './slices/referralSlice';

const store = configureStore({
    reducer: {
        user: userReducer,
        experiences: experienceReducer,
        projects: projectReducer,
        educations: educationReducer,
        certifications: certificationReducer,
        publications: publicationReducer,
        jobs: jobsReducer,
        myJobs: myJobsReducer,
        companies: companiesReducer,
        resumeTemplates: resumeTemplatesReducer,
        resumeEditor: resumeEditorReducer,
        resumes: resumesReducer,
        jobOptimizer: jobOptimizerReducer,
        coverLetters: coverLettersReducer,
        coverLetterEditor: coverLetterEditorReducer,
        coverLetterResumes: coverLetterResumesReducer,
        coverLetterTemplates: coverLetterTemplatesReducer,
        wizard: wizardReducer,
        jobMatch: jobMatchReducer,
        billing: billingReducer,
        referrals: referralReducer,
    },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;


// Store configuration
export default store;
