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
import templatesReducer from './slices/cover-letters/templatesSlice';
import resumesReducer from './slices/cover-letters/resumesSlice';
import coverLettersReducer from './slices/cover-letters/coverLettersSlice';
import wizardReducer from './slices/cover-letters/wizardSlice';
import editorReducer from './slices/cover-letters/editorSlice';
import { statePersistenceMiddleware } from './middleware/statePersistenceMiddleware';

const store = configureStore({
    reducer: {
        user: userReducer,
        experiences: experienceReducer,
        projects: projectReducer,
        educations: educationReducer,
        certifications: certificationReducer,
        publications: publicationReducer,
        jobs: jobsReducer,
        companies: companiesReducer,
        myJobs: myJobsReducer,
        templates: templatesReducer,
        resumes: resumesReducer,
        coverLetters: coverLettersReducer,
        wizard: wizardReducer,
        editor: editorReducer,
    },
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware().concat(statePersistenceMiddleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;


// Store configuration
export default store;
