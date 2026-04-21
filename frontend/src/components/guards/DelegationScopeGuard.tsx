import { useSelector } from 'react-redux';
import type { RootState } from '../../store';
import { hasAnyDelegationScope } from '../../utils/delegationScopes';

interface DelegationScopeGuardProps {
  requiredScopes: string[];
  children: React.ReactNode;
}

export default function DelegationScopeGuard({
  requiredScopes,
  children,
}: DelegationScopeGuardProps) {
  const profile = useSelector((state: RootState) => state.user.profile);
  const delegation = useSelector((state: RootState) => state.delegation);

  const isDelegatedAgentSession =
    profile?.role === 'agent' && Boolean(delegation.userId);

  if (!isDelegatedAgentSession) {
    return <>{children}</>;
  }

  if (hasAnyDelegationScope(delegation.scopes, requiredScopes)) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-[55vh] w-full flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold text-gray-900">
          Feature unavailable in this session
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          Your delegated permissions do not include this feature.
        </p>
      </div>
    </div>
  );
}