import type { UserRole } from '@/types/auth';

export const ADMIN_STAFF_ROLES: readonly UserRole[] = [
  'super_admin',
  'sub_admin',
  'commercial_manager',
  'sales_rep',
  'catalog_manager',
  'logistics_operator',
  'financial_analyst',
  'support_agent',
] as const;

export const CUSTOMER_ROLES: readonly UserRole[] = [
  'customer_buyer',
  'customer_approver',
  'customer_viewer',
] as const;

export function isAdminStaffRole(role: UserRole): boolean {
  return ADMIN_STAFF_ROLES.includes(role);
}

export function isCustomerRole(role: UserRole): boolean {
  return CUSTOMER_ROLES.includes(role);
}

/**
 * Returns the default internal route for a given role within its target environment.
 */
export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case 'super_admin':
    case 'sub_admin':
    case 'commercial_manager':
    case 'sales_rep':
      return '/';
    case 'catalog_manager':
      return '/produtos';
    case 'logistics_operator':
      return '/estoque';
    case 'financial_analyst':
      return '/financeiro';
    case 'support_agent':
      return '/suporte';
    case 'customer_buyer':
    case 'customer_approver':
    case 'customer_viewer':
      return '/';
    default:
      return '/';
  }
}

export type AppEnvironment = 'admin' | 'client';

export interface RedirectDecision {
  allowed: boolean;
  targetType: 'internal' | 'external' | 'none';
  destination: string;
}

/**
 * Security and redirection function that determines whether a user
 * belongs in the current app environment and where to send them.
 */
export function resolveRoleRedirect(
  role: UserRole | null | undefined,
  currentApp: AppEnvironment
): RedirectDecision {
  if (!role) {
    return {
      allowed: false,
      targetType: 'internal',
      destination: '/login',
    };
  }

  const isStaff = isAdminStaffRole(role);
  const isCustomer = isCustomerRole(role);

  if (currentApp === 'admin') {
    if (isStaff) {
      return {
        allowed: true,
        targetType: 'internal',
        destination: getDefaultRouteForRole(role),
      };
    }

    const clientUrl =
      process.env.NEXT_PUBLIC_CLIENT_URL || 'http://localhost:3001';
    return {
      allowed: false,
      targetType: 'external',
      destination: clientUrl,
    };
  }

  // currentApp === 'client'
  if (isCustomer) {
    return {
      allowed: true,
      targetType: 'internal',
      destination: getDefaultRouteForRole(role),
    };
  }

  const adminUrl =
    process.env.NEXT_PUBLIC_ADMIN_URL || 'http://localhost:3001';
  return {
    allowed: false,
    targetType: 'external',
    destination: adminUrl,
  };
}
