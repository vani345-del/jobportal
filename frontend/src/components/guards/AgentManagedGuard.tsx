import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import type { RootState } from '../../store';

interface AgentManagedGuardProps {
    children: React.ReactNode;
}

export default function AgentManagedGuard({ children }: AgentManagedGuardProps) {
    const agentManaged = useSelector((state: RootState) => state.agentManaged);
    const navigate = useNavigate();

    if (agentManaged?.isManagedByAgent) {
        return (
            <div className="min-h-[70vh] w-full flex flex-col items-center justify-center px-4 bg-[#F3F1E4] rounded-2xl border border-gray-200 mt-8 max-w-4xl mx-auto">
                <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mb-6 shadow-sm border border-blue-200">
                    <svg className="w-10 h-10 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                </div>
                <div className="max-w-lg text-center">
                    <h1 className="text-3xl font-bold text-gray-900 mb-4">
                        Read-Only Mode
                    </h1>
                    <p className="text-lg text-gray-600 mb-8 leading-relaxed">
                        Your assigned career agent is currently managing this feature on your behalf.
                        You cannot create new items or initiate actions while in read-only mode, but you can view your existing data.
                    </p>
                    <div className="flex justify-center gap-4">
                        <button 
                            onClick={() => navigate(-1)}
                            className="px-8 py-3 bg-white text-gray-700 rounded-xl font-bold border border-gray-200 hover:bg-gray-50 transition-colors shadow-sm"
                        >
                            Go Back
                        </button>
                        <button 
                            onClick={() => navigate('/dashboard')}
                            className="px-8 py-3 bg-[#059669] text-white rounded-xl font-bold hover:bg-[#047857] transition-colors shadow-sm shadow-[#059669]/20"
                        >
                            Go to Dashboard
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return <>{children}</>;
}
