export function hasDelegationScope(
  scopes: string[] | null | undefined,
  requiredScope: string,
): boolean {
  if (!requiredScope) return true;
  const normalizedScopes = new Set(
    (scopes ?? []).map((scope) => scope.trim().toLowerCase()),
  );
  return normalizedScopes.has(requiredScope.trim().toLowerCase());
}

export function hasAnyDelegationScope(
  scopes: string[] | null | undefined,
  requiredScopes: string[],
): boolean {
  if (!requiredScopes?.length) return true;
  return requiredScopes.some((scope) => hasDelegationScope(scopes, scope));
}