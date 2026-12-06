export function canManageStayzProperty(business: { role?: unknown; verification?: unknown }): boolean {
  return business.verification !== 'restricted' && (business.role === 'owner' || business.role === 'admin');
}
