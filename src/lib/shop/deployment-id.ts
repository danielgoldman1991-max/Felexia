/** The deployment that rendered this process. Vercel sets the id at build and at runtime. */
export function shopDeploymentId(): string {
  const id = process.env.VERCEL_DEPLOYMENT_ID?.trim() || process.env.NEXT_PUBLIC_VERCEL_DEPLOYMENT_ID?.trim() || "";
  return id || "local";
}
