import React from 'react';

export const GeneratingAnimation: React.FC = () => {
    return (
        <div className="relative flex items-center justify-center h-48 sm:h-56 w-full">
            {/* Container */}
            <div className="relative w-48 sm:w-64 h-48 sm:h-64">
                {/* Background glow effect */}
                <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-40 h-40 bg-[#10B981] opacity-10 rounded-full blur-3xl animate-pulse" />
                </div>

                {/* Document Icons - Positioned around center with more spacing */}
                {/* Document 1 - Top Left */}
                <div
                    className="absolute top-0 left-0 w-12 h-16 opacity-70"
                    style={{
                        animation: 'scanDocument1 6s ease-in-out infinite',
                    }}
                >
                    <svg viewBox="0 0 24 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="2" y="2" width="20" height="28" rx="2" fill="white" stroke="#10B981" strokeWidth="1.5" />
                        <line x1="6" y1="8" x2="18" y2="8" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                        <line x1="6" y1="13" x2="18" y2="13" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                        <line x1="6" y1="18" x2="15" y2="18" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                        <line x1="6" y1="23" x2="16" y2="23" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                </div>

                {/* Document 2 - Top Right */}
                <div
                    className="absolute top-0 right-0 w-12 h-16 opacity-70"
                    style={{
                        animation: 'scanDocument2 6s ease-in-out infinite 1.2s',
                    }}
                >
                    <svg viewBox="0 0 24 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="2" y="2" width="20" height="28" rx="2" fill="white" stroke="#10B981" strokeWidth="1.5" />
                        <line x1="6" y1="8" x2="18" y2="8" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                        <line x1="6" y1="13" x2="18" y2="13" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                        <line x1="6" y1="18" x2="15" y2="18" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                        <line x1="6" y1="23" x2="16" y2="23" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                </div>

                {/* Document 3 - Bottom Left */}
                <div
                    className="absolute bottom-0 left-0 w-12 h-16 opacity-70"
                    style={{
                        animation: 'scanDocument3 6s ease-in-out infinite 2.4s',
                    }}
                >
                    <svg viewBox="0 0 24 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="2" y="2" width="20" height="28" rx="2" fill="white" stroke="#10B981" strokeWidth="1.5" />
                        <line x1="6" y1="8" x2="18" y2="8" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                        <line x1="6" y1="13" x2="18" y2="13" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                        <line x1="6" y1="18" x2="15" y2="18" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                        <line x1="6" y1="23" x2="16" y2="23" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                </div>

                {/* Document 4 - Bottom Right */}
                <div
                    className="absolute bottom-0 right-0 w-12 h-16 opacity-70"
                    style={{
                        animation: 'scanDocument4 6s ease-in-out infinite 3.6s',
                    }}
                >
                    <svg viewBox="0 0 24 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="2" y="2" width="20" height="28" rx="2" fill="white" stroke="#10B981" strokeWidth="1.5" />
                        <line x1="6" y1="8" x2="18" y2="8" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                        <line x1="6" y1="13" x2="18" y2="13" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                        <line x1="6" y1="18" x2="15" y2="18" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                        <line x1="6" y1="23" x2="16" y2="23" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                </div>

                {/* Document 5 - Middle Left */}
                <div
                    className="absolute top-1/2 -left-4 -translate-y-1/2 w-12 h-16 opacity-70"
                    style={{
                        animation: 'scanDocument5 6s ease-in-out infinite 4.8s',
                    }}
                >
                    <svg viewBox="0 0 24 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="2" y="2" width="20" height="28" rx="2" fill="white" stroke="#10B981" strokeWidth="1.5" />
                        <line x1="6" y1="8" x2="18" y2="8" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                        <line x1="6" y1="13" x2="18" y2="13" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                        <line x1="6" y1="18" x2="15" y2="18" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                        <line x1="6" y1="23" x2="16" y2="23" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                </div>

                {/* Magnifying Glass - Center (Always on top) */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
                    <div
                        className="relative"
                        style={{
                            animation: 'floatMagnifier 3s ease-in-out infinite',
                        }}
                    >
                        {/* Glow effect when scanning */}
                        <div
                            className="absolute inset-0 -m-4"
                            style={{
                                animation: 'glowPulse 6s ease-in-out infinite',
                            }}
                        >
                            <div className="w-full h-full bg-[#10B981] opacity-0 rounded-full blur-xl" />
                        </div>

                        {/* Magnifying glass SVG - Truly centered */}
                        <svg width="80" height="80" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
                            {/* Glass circle centered at 40,40 */}
                            <circle cx="40" cy="40" r="24" fill="white" fillOpacity="0.9" stroke="#10B981" strokeWidth="3" />
                            <circle cx="40" cy="40" r="20" fill="none" stroke="#10B981" strokeWidth="2" strokeOpacity="0.3" />

                            {/* Handle starting from circle edge */}
                            <line x1="57" y1="57" x2="75" y2="75" stroke="#10B981" strokeWidth="6" strokeLinecap="round" />

                            {/* Shine effect centered */}
                            <path d="M 28 28 Q 33 33 28 38" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
                        </svg>

                        {/* Shadow */}
                        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-16 h-2 bg-black opacity-10 rounded-full blur-sm" />
                    </div>
                </div>
            </div>

            {/* CSS Animations */}
            <style>{`
                @keyframes scanDocument1 {
                    0%, 100% {
                        transform: translate(0, 0) scale(1) rotate(-5deg);
                        opacity: 0.7;
                    }
                    15%, 25% {
                        transform: translate(24px, 12px) scale(0.9) rotate(0deg);
                        opacity: 1;
                        z-index: 5;
                    }
                }

                @keyframes scanDocument2 {
                    0%, 100% {
                        transform: translate(0, 0) scale(1) rotate(5deg);
                        opacity: 0.7;
                    }
                    15%, 25% {
                        transform: translate(-24px, 12px) scale(0.9) rotate(0deg);
                        opacity: 1;
                        z-index: 5;
                    }
                }

                @keyframes scanDocument3 {
                    0%, 100% {
                        transform: translate(0, 0) scale(1) rotate(-3deg);
                        opacity: 0.7;
                    }
                    15%, 25% {
                        transform: translate(24px, -12px) scale(0.9) rotate(0deg);
                        opacity: 1;
                        z-index: 5;
                    }
                }

                @keyframes scanDocument4 {
                    0%, 100% {
                        transform: translate(0, 0) scale(1) rotate(3deg);
                        opacity: 0.7;
                    }
                    15%, 25% {
                        transform: translate(-24px, -12px) scale(0.9) rotate(0deg);
                        opacity: 1;
                        z-index: 5;
                    }
                }

                @keyframes scanDocument5 {
                    0%, 100% {
                        transform: translate(0, 0) scale(1) rotate(-2deg);
                        opacity: 0.7;
                    }
                    15%, 25% {
                        transform: translate(40px, 0) scale(0.9) rotate(0deg);
                        opacity: 1;
                        z-index: 5;
                    }
                }

                @keyframes floatMagnifier {
                    0%, 100% {
                        transform: translateY(0px);
                    }
                    50% {
                        transform: translateY(-8px);
                    }
                }

                @keyframes glowPulse {
                    0%, 100% {
                        opacity: 0;
                    }
                    15%, 25% {
                        opacity: 0.3;
                    }
                }
            `}</style>
        </div>
    );
};
