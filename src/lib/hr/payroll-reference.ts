import { MA_PAYROLL_2026 } from "@/lib/hr/ma-payroll-2026";
import { payrollRulesForYear } from "@/lib/hr/ma-payroll";

/** Barème mensuel dérivé du barème annuel, pour le contrôle SQL des paramètres. Le calcul des bulletins utilise le référentiel annuel de la période. */
const MONTHLY_IR_2026 = [
  { from: 0, to: 3333.33, rate: 0, deduction: 0 },
  { from: 3333.34, to: 5000, rate: 10, deduction: 333.33 },
  { from: 5000.01, to: 6666.67, rate: 20, deduction: 833.33 },
  { from: 6666.68, to: 8333.33, rate: 30, deduction: 1500 },
  { from: 8333.34, to: 15000, rate: 34, deduction: 1833.33 },
  { from: 15000.01, to: null, rate: 37, deduction: 2283.33 },
];

type MonthlyBracket = { from: number; to: number | null; rate: number; deduction: number };

function monthlyIrFromAnnual(year: number): MonthlyBracket[] {
  if (year <= 2026) return MONTHLY_IR_2026;
  const brackets = payrollRulesForYear(year).irBrackets;
  let previous = 0;
  return brackets.map((bracket, index) => {
    const to = Number.isFinite(bracket.to) ? Math.round((bracket.to / 12) * 100) / 100 : null;
    const from = index === 0 ? 0 : Math.round((previous + 0.01) * 100) / 100;
    previous = Number.isFinite(bracket.to) ? bracket.to / 12 : previous;
    return {
      from,
      to,
      rate: bracket.rate,
      deduction: Math.round((bracket.deduction / 12) * 100) / 100,
    };
  });
}

function referenceSettings(organizationId: string, year: number) {
  const rules = payrollRulesForYear(year);
  return {
    organization_id: organizationId,
    default_weekly_hours: 44,
    default_annual_leave_days: MA_PAYROLL_2026.annualLeaveDays,
    leave_accrual_days_per_month: 1.5,
    payroll_currency: "MAD",
    payroll_rounding: "nearest_cent",
    cnss_enabled: true,
    amo_enabled: true,
    ir_enabled: true,
    cnss_employee_rate: MA_PAYROLL_2026.cnssEmployeeRate,
    // Taux combiné stocké (8,98 % + 6,40 %). Le calcul légal n'applique pas ce total au plafond :
    // 8,98 % sur la base plafonnée, 6,40 % sur le brut entier.
    cnss_employer_rate: Math.round((MA_PAYROLL_2026.cnssEmployerSocialRate + MA_PAYROLL_2026.cnssEmployerFamilyRate) * 100) / 100,
    amo_employee_rate: MA_PAYROLL_2026.amoEmployeeRate,
    amo_employer_rate: MA_PAYROLL_2026.amoEmployerRate,
    cnss_monthly_ceiling: MA_PAYROLL_2026.cnssMonthlyCeiling,
    ir_brackets: monthlyIrFromAnnual(year),
    payroll_rules: {
      schemaStatus: year <= 2026 ? "reference_2026" : `reference_${rules.year}`,
      officialConformityClaim: false,
      source: year <= 2026 ? "MA_PAYROLL_2026" : `MA_PAYROLL_${rules.year}`,
    },
    updated_at: new Date().toISOString(),
  };
}

export function payrollReference2026Settings(organizationId: string) {
  return referenceSettings(organizationId, 2026);
}

export function payrollReferenceSettingsForYear(organizationId: string, year: number) {
  return referenceSettings(organizationId, year);
}

type StoredPayrollSettings = {
  cnss_employee_rate?: number | null;
  cnss_employer_rate?: number | null;
  amo_employee_rate?: number | null;
  amo_employer_rate?: number | null;
  cnss_monthly_ceiling?: number | null;
  ir_brackets?: Array<{ from?: number; to?: number | null; rate?: number; deduction?: number }> | null;
  payroll_rules?: { schemaStatus?: string; source?: string } | null;
};

function sameNumber(left: unknown, right: unknown) {
  if (left == null && right == null) return true;
  return Number(left) === Number(right);
}

function bracketsEqual(
  left: StoredPayrollSettings["ir_brackets"],
  right: StoredPayrollSettings["ir_brackets"],
) {
  const a = left ?? [];
  const b = right ?? [];
  if (a.length !== b.length) return false;
  return a.every((item, index) => {
    const other = b[index];
    return sameNumber(item.from, other?.from)
      && ((item.to == null && other?.to == null) || sameNumber(item.to, other?.to))
      && sameNumber(item.rate, other?.rate)
      && sameNumber(item.deduction ?? 0, other?.deduction ?? 0);
  });
}

/** Vrai si les paramètres enregistrés s'écartent du référentiel légal de l'année. */
export function payrollSettingsAreCustom(settings: StoredPayrollSettings | null | undefined, year = 2026): boolean {
  if (!settings) return false;
  const reference = payrollReferenceSettingsForYear("org", year);
  const source = settings.payroll_rules?.source;
  const status = settings.payroll_rules?.schemaStatus;
  if (source && !["MA_PAYROLL_2026", `MA_PAYROLL_${year}`, "MA_PAYROLL_2027"].includes(source) && status !== "preparatory") {
    return true;
  }
  if (settings.cnss_employee_rate != null && !sameNumber(settings.cnss_employee_rate, reference.cnss_employee_rate)) return true;
  if (settings.cnss_employer_rate != null && !sameNumber(settings.cnss_employer_rate, reference.cnss_employer_rate)) return true;
  if (settings.amo_employee_rate != null && !sameNumber(settings.amo_employee_rate, reference.amo_employee_rate)) return true;
  if (settings.amo_employer_rate != null && !sameNumber(settings.amo_employer_rate, reference.amo_employer_rate)) return true;
  if (settings.cnss_monthly_ceiling != null && !sameNumber(settings.cnss_monthly_ceiling, reference.cnss_monthly_ceiling)) return true;
  if (Array.isArray(settings.ir_brackets) && settings.ir_brackets.length > 0 && !bracketsEqual(settings.ir_brackets, reference.ir_brackets) && !bracketsEqual(settings.ir_brackets, MONTHLY_IR_2026)) {
    return true;
  }
  return false;
}

export const CUSTOM_PAYROLL_SETTINGS_MESSAGE = "Les paramètres de paie de cette organisation sont personnalisés. Ils n'ont pas été écrasés. Le calcul utilise le référentiel légal de la période.";
