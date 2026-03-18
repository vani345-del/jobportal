import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';

interface ReportJobModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (reason: string, details: string) => Promise<void>;
    isSubmitting: boolean;
}

const REPORT_REASONS = [
    'Inaccurate Information',
    'Scam or Fraud',
    'Offensive Content',
    'Other',
];

const ReportJobModal: React.FC<ReportJobModalProps> = ({
    isOpen,
    onClose,
    onSubmit,
    isSubmitting,
}) => {
    const [selectedReason, setSelectedReason] = useState(REPORT_REASONS[0]);
    const [details, setDetails] = useState('');
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        return () => setMounted(false);
    }, []);

    const handleSubmit = async () => {
        const fullReason = details.trim()
            ? `${selectedReason} — ${details.trim()}`
            : selectedReason;
        await onSubmit(fullReason, details);
    };

    const handleClose = () => {
        if (isSubmitting) return;
        setSelectedReason(REPORT_REASONS[0]);
        setDetails('');
        onClose();
    };

    if (!mounted) return null;

    const modalContent = (
        <AnimatePresence>
            {isOpen && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 1000000 }}>
                    {/* Dark blurred overlay */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={handleClose}
                        style={{
                            position: 'fixed',
                            inset: 0,
                            background: 'rgba(15, 23, 42, 0.65)',
                            backdropFilter: 'blur(6px)',
                            WebkitBackdropFilter: 'blur(6px)',
                            cursor: isSubmitting ? 'default' : 'pointer',
                        }}
                    />

                    {/* Modal Container */}
                    <div
                        style={{
                            position: 'fixed',
                            inset: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '16px',
                            pointerEvents: 'none',
                        }}
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                            style={{
                                background: '#F5F8F7',
                                border: '1.5px dashed #059669',
                                borderRadius: '24px',
                                width: '100%',
                                maxWidth: '460px',
                                boxShadow: '0 25px 70px rgba(0,0,0,0.25)',
                                overflow: 'hidden',
                                pointerEvents: 'auto',
                            }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Header */}
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '24px 24px 0 24px',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <div
                                        style={{
                                            width: '40px',
                                            height: '40px',
                                            borderRadius: '12px',
                                            background: '#ECFDF5',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            flexShrink: 0,
                                        }}
                                    >
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                            <circle cx="12" cy="12" r="10" />
                                            <line x1="12" y1="8" x2="12" y2="12" />
                                            <line x1="12" y1="16" x2="12.01" y2="16" />
                                        </svg>
                                    </div>
                                    <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#111827', letterSpacing: '-0.02em' }}>
                                        Report This Job
                                    </h2>
                                </div>
                                <button
                                    onClick={handleClose}
                                    disabled={isSubmitting}
                                    style={{
                                        background: '#fff',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '8px',
                                        width: '32px',
                                        height: '32px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        cursor: isSubmitting ? 'not-allowed' : 'pointer',
                                        color: '#9ca3af',
                                        transition: 'all 0.2s',
                                    }}
                                    aria-label="Close"
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="18" y1="6" x2="6" y2="18" />
                                        <line x1="6" y1="6" x2="18" y2="18" />
                                    </svg>
                                </button>
                            </div>

                            <p
                                style={{
                                    margin: '12px 24px 20px',
                                    fontSize: '14px',
                                    color: '#64748b',
                                    lineHeight: '1.6',
                                }}
                            >
                                We take safety seriously. Please select the reason why you are
                                reporting this job listing to help us investigate.
                            </p>

                            <div
                                style={{
                                    margin: '0 24px',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '16px',
                                    overflow: 'hidden',
                                    background: '#fff',
                                }}
                            >
                                {REPORT_REASONS.map((reason, idx) => {
                                    const selected = selectedReason === reason;
                                    return (
                                        <label
                                            key={reason}
                                            onClick={() => !isSubmitting && setSelectedReason(reason)}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '14px',
                                                padding: '16px 20px',
                                                cursor: isSubmitting ? 'default' : 'pointer',
                                                borderBottom: idx < REPORT_REASONS.length - 1 ? '1px solid #f1f5f9' : 'none',
                                                background: selected ? '#F0FDF4' : '#fff',
                                                transition: 'all 0.2s',
                                            }}
                                        >
                                            <div
                                                style={{
                                                    width: '22px',
                                                    height: '22px',
                                                    borderRadius: '50%',
                                                    border: selected ? '2px solid #059669' : '2px solid #cbd5e1',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    flexShrink: 0,
                                                    background: '#fff',
                                                    transition: 'all 0.2s',
                                                    boxShadow: selected ? '0 0 0 4px rgba(5, 150, 105, 0.1)' : 'none',
                                                }}
                                            >
                                                {selected && (
                                                    <div
                                                        style={{
                                                            width: '10px',
                                                            height: '10px',
                                                            borderRadius: '50%',
                                                            background: '#059669',
                                                        }}
                                                    />
                                                )}
                                            </div>
                                            <span style={{ fontSize: '15px', color: '#1e293b', fontWeight: selected ? 700 : 500 }}>
                                                {reason}
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>

                            <div style={{ margin: '20px 24px 0' }}>
                                <p style={{ margin: '0 0 10px', fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>
                                    Additional details <span style={{ fontWeight: 400, color: '#94a3b8' }}>(Optional)</span>
                                </p>
                                <textarea
                                    value={details}
                                    onChange={(e) => setDetails(e.target.value)}
                                    disabled={isSubmitting}
                                    rows={3}
                                    maxLength={500}
                                    placeholder="Please provide any extra information..."
                                    style={{
                                        width: '100%',
                                        padding: '14px 16px',
                                        border: '1px solid #e2e8f0',
                                        borderRadius: '12px',
                                        fontSize: '14px',
                                        color: '#334155',
                                        resize: 'none',
                                        boxSizing: 'border-box',
                                        outline: 'none',
                                        fontFamily: 'inherit',
                                        background: isSubmitting ? '#f8fafc' : '#fff',
                                        lineHeight: '1.6',
                                        transition: 'all 0.2s',
                                    }}
                                />
                            </div>

                            <div
                                style={{
                                    display: 'flex',
                                    gap: '12px',
                                    padding: '20px 24px 24px',
                                }}
                            >
                                <button
                                    onClick={handleClose}
                                    disabled={isSubmitting}
                                    style={{
                                        flex: 1,
                                        padding: '14px 0',
                                        borderRadius: '12px',
                                        border: '1px solid #e2e8f0',
                                        background: '#fff',
                                        fontSize: '15px',
                                        fontWeight: 700,
                                        color: '#475569',
                                        cursor: isSubmitting ? 'not-allowed' : 'pointer',
                                        transition: 'all 0.2s',
                                    }}
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSubmit}
                                    disabled={isSubmitting}
                                    style={{
                                        flex: 1,
                                        padding: '14px 0',
                                        borderRadius: '12px',
                                        border: 'none',
                                        background: isSubmitting ? '#94a3b8' : '#111827',
                                        fontSize: '15px',
                                        fontWeight: 700,
                                        color: '#fff',
                                        cursor: isSubmitting ? 'not-allowed' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '10px',
                                        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                                        boxShadow: isSubmitting ? 'none' : '0 10px 25px -5px rgba(17, 24, 39, 0.25)',
                                    }}
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                                        <line x1="4" y1="22" x2="4" y2="15" />
                                    </svg>
                                    {isSubmitting ? 'Submitting...' : 'Submit Report'}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                </div>
            )}
        </AnimatePresence>
    );

    return createPortal(modalContent, document.body);
};

export default ReportJobModal;
