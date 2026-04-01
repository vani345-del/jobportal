import React, { useEffect, useState } from 'react';

interface AiInstructionModalProps {
    isOpen: boolean;
    title?: string;
    isSubmitting?: boolean;
    onClose: () => void;
    onAskAi: (instruction: string) => Promise<void> | void;
    onUseDefault: () => Promise<void> | void;
}

const AiInstructionModal: React.FC<AiInstructionModalProps> = ({
    isOpen,
    title = 'AI Magic',
    isSubmitting = false,
    onClose,
    onAskAi,
    onUseDefault,
}) => {
    const [instruction, setInstruction] = useState('');

    useEffect(() => {
        if (isOpen) {
            setInstruction('');
        }
    }, [isOpen]);

    if (!isOpen) return null;

    return (
        <div
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0, 0, 0, 0.35)',
                zIndex: 12000,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '16px',
            }}
            onClick={(e) => {
                if (e.target === e.currentTarget && !isSubmitting) {
                    onClose();
                }
            }}
        >
            <div
                style={{
                    width: '520px',
                    maxWidth: '100%',
                    background: '#fff',
                    borderRadius: '12px',
                    boxShadow: '0 12px 36px rgba(0,0,0,0.2)',
                    border: '1px solid #e5e7eb',
                    overflow: 'hidden',
                }}
            >
                <div style={{ padding: '16px 18px', borderBottom: '1px solid #f3f4f6' }}>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#111827' }}>{title}</h3>
                    <p style={{ margin: '6px 0 0', fontSize: '13px', color: '#6b7280' }}>
                        Add custom instructions. If your section description is empty, this text will be used as the AI input.
                    </p>
                </div>

                <div style={{ padding: '16px 18px' }}>
                    <textarea
                        value={instruction}
                        onChange={(e) => setInstruction(e.target.value)}
                        placeholder="Example: Focus on leadership impact and include measurable outcomes."
                        rows={4}
                        disabled={isSubmitting}
                        style={{
                            width: '100%',
                            border: '1px solid #d1d5db',
                            borderRadius: '8px',
                            padding: '10px 12px',
                            fontSize: '14px',
                            color: '#111827',
                            resize: 'vertical',
                            boxSizing: 'border-box',
                            outline: 'none',
                            fontFamily: 'inherit',
                            background: isSubmitting ? '#f9fafb' : '#fff',
                        }}
                    />
                </div>

                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        gap: '10px',
                        padding: '0 18px 16px',
                    }}
                >
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSubmitting}
                        style={{
                            border: '1px solid #e5e7eb',
                            background: '#fff',
                            color: '#374151',
                            borderRadius: '8px',
                            padding: '8px 14px',
                            fontSize: '13px',
                            fontWeight: 600,
                            cursor: isSubmitting ? 'not-allowed' : 'pointer',
                        }}
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        onClick={onUseDefault}
                        disabled={isSubmitting}
                        style={{
                            border: '1px solid #d1d5db',
                            background: '#f9fafb',
                            color: '#374151',
                            borderRadius: '8px',
                            padding: '8px 14px',
                            fontSize: '13px',
                            fontWeight: 600,
                            cursor: isSubmitting ? 'not-allowed' : 'pointer',
                        }}
                    >
                        Use Default Prompt
                    </button>

                    <button
                        type="button"
                        onClick={() => onAskAi(instruction.trim())}
                        disabled={isSubmitting}
                        style={{
                            border: '1px solid #111827',
                            background: '#111827',
                            color: '#fff',
                            borderRadius: '8px',
                            padding: '8px 14px',
                            fontSize: '13px',
                            fontWeight: 600,
                            cursor: isSubmitting ? 'not-allowed' : 'pointer',
                        }}
                    >
                        {isSubmitting ? 'Asking AI...' : 'Ask AI'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AiInstructionModal;
