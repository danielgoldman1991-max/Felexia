const hasText = (value: unknown) => typeof value === "string" && value.trim().length > 0;

/** Completion of the ESSENTIEL "company" getting-started step.
 * Name and city are enough to move on. A missing address alone does not block:
 * legal mentions (ICE, address, IF, RC) are recalled before the first validated invoice.
 */
export function essentialCompanyStepStatus(input: { name?: unknown; address?: unknown; city?: unknown }): {
  completed: boolean;
  optional: boolean;
} {
  const hasName = hasText(input.name);
  const hasCity = hasText(input.city);
  const hasAddress = hasText(input.address);
  const identityOk = hasName && hasCity;
  return {
    completed: identityOk && hasAddress,
    optional: identityOk && !hasAddress,
  };
}
