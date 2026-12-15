export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { warnIfPreviewUsesProductionSupabase } = await import("@/lib/security/preview-environment");
  warnIfPreviewUsesProductionSupabase();
}
