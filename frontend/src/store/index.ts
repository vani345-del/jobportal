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
    resumeVersionsReducer,
} from './slices/resume-builder';
import coverLettersReducer from './slices/cover-letters/coverLettersSlice';
import coverLetterEditorReducer from './slices/cover-letters/editorSlice';
import coverLetterResumesReducer from './slices/cover-letters/resumesSlice';
import coverLetterTemplatesReducer from './slices/cover-letters/templatesSlice';
import wizardReducer from './slices/cover-letters/wizardSlice';
import jobMatchReducer from './slices/jobMatchSlice';
import referralReducer from './slices/referralSlice';
import billingReducer from './slices/billingSlice';
import { adminConsultationReducer, adminEventsReducer } from './slices/admin';
import { consultantExpertiseReducer } from './slices/consultant';
import notificationReducer from './slices/notifications/notificationSlice';
import delegationReducer from './slices/delegationSlice';
import agentManagedReducer from './slices/agentManagedSlice';
import { statePersistenceMiddleware, loadState } from './middleware/statePersistenceMiddleware';
import { setFilters, setPage } from './slices/jobsSlice';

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
        resumeVersions: resumeVersionsReducer,
        jobOptimizer: jobOptimizerReducer,
        coverLetters: coverLettersReducer,
        coverLetterEditor: coverLetterEditorReducer,
        coverLetterResumes: coverLetterResumesReducer,
        coverLetterTemplates: coverLetterTemplatesReducer,
        wizard: wizardReducer,
        jobMatch: jobMatchReducer,
        referrals: referralReducer,
        billing: billingReducer,
        adminConsultation: adminConsultationReducer,
        adminEvents: adminEventsReducer,
        consultantExpertise: consultantExpertiseReducer,
        notifications: notificationReducer,
        delegation: delegationReducer,
        agentManaged: agentManagedReducer,
    },
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware({
            serializableCheck: {
                warnAfter: 128,
                ignoredPaths: ['resumeTemplates.templates'],
                ignoredActions: ['resumeTemplates/fetchTemplates/fulfilled'],
            },
            immutableCheck: {
                warnAfter: 128,
                ignoredPaths: ['resumeTemplates.templates'],
            },
        }).concat(statePersistenceMiddleware),
});

const persistedState = loadState();
if (persistedState?.filters) {
    store.dispatch(setFilters(persistedState.filters));
}
if (persistedState?.pagination?.page) {
    store.dispatch(setPage(persistedState.pagination.page));
}

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;


// Store configuration
export default store;
