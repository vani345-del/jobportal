import { configureStore } from '@reduxjs/toolkit';
import userReducer from './slices/profile/userSlice';
import experienceReducer from './slices/profile/experienceSlice';
import projectReducer from './slices/profile/projectSlice';
import educationReducer from './slices/profile/educationSlice';
import certificationReducer from './slices/profile/certificationSlice';
import publicationReducer from './slices/profile/publicationSlice';
import companiesReducer from './slices/companiesSlice';
import jobsReducer from './slices/jobsSlice';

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
    },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;


// Store configuration
export default store;
