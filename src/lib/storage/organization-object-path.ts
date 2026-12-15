const ORGANIZATION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Logo objects use the organization id as the first path segment.
 * Older objects stay readable under organizations/<organization_id>/.
 */
export function organizationLogoObjectPath(organizationId: string, fileName: string): string {
  return `${organizationId}/${fileName}`;
}

export function isOrganizationOwnedObjectPath(path: string, organizationId: string): boolean {
  if (!ORGANIZATION_ID.test(organizationId) || path.includes("..")) return false;
  return path.startsWith(`${organizationId}/`) || path.startsWith(`organizations/${organizationId}/`);
}
