import React, { createContext, useContext, useState } from 'react';

interface SSOContextType {
    isProcessingSSO: boolean;
    setIsProcessingSSO: (value: boolean) => void;
}

const SSOContext = createContext<SSOContextType | undefined>(undefined);

export function SSOProvider({ children }: { children: React.ReactNode }) {
    const [isProcessingSSO, setIsProcessingSSO] = useState(false);

    return (
        <SSOContext.Provider value={{ isProcessingSSO, setIsProcessingSSO }}>
            {children}
        </SSOContext.Provider>
    );
}

export function useSSO() {
    const context = useContext(SSOContext);
    if (!context) {
        throw new Error('useSSO must be used within SSOProvider');
    }
    return context;
}
