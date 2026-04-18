declare global {
  interface Window {
    // any global window extensions if needed
  }
}

declare module '@geoapify/react-geocoder-autocomplete';
declare module '@geoapify/geocoder-autocomplete';

import { Provider } from 'react-redux'
import store from './store'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ClerkProvider } from '@clerk/clerk-react'
import './index.css'
import App from './App.tsx'
import './utils/clearFiltersDebug'  // Load debug utilities
import { setupDelegationInterceptor } from './utils/axiosDelegationInterceptor'

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

if (!PUBLISHABLE_KEY) {
  throw new Error("Missing Publishable Key")
}

setupDelegationInterceptor(store)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <ClerkProvider
        publishableKey={PUBLISHABLE_KEY}
        signInUrl="/login"
        signUpUrl="/register"
        signInFallbackRedirectUrl="/sso-callback"
        signUpFallbackRedirectUrl="/sso-callback"
      >
        <App />
      </ClerkProvider>
    </Provider>
  </StrictMode>,
)
