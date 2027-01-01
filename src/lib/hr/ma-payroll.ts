/**
 * Calcul de paie marocaine selon l'année de la période.
 * 2026 conserve le référentiel historique. À compter de 2027, le barème,
 * les frais professionnels et les charges de famille suivent la loi n° 60-26.
 * Ce n'est pas une déclaration Damancom ni un bulletin opposable.
 */
import {
  calculateMoroccanPayslip2026,
  cnssFamilyAllowanceBase,
  cnssSocialContributionBase,
  completedYears,
  MA_PAYROLL_2026,
  roundMoney,
  seniorityRate,
  type MoroccanPayslipInput,
} from "@/lib/hr/ma-payroll-2026";

export type IrBracket = { to: number; rate: number; deduction: number };

export type PayrollYearRules = {
  year: number;
  label: string;
  professionalExpenseMode: "2026" | "flat";
  professionalExpenseRate: number;
  professionalExpenseAnnualCap: number;
  familyReductionAnnual: number;
  familyReductionAnnualCap: number;
  familyReductionMaxDependents: number;
  irBrackets: readonly IrBracket[];
};

const IR_2027: readonly IrBracket[] = [
  { to: 60_000, rate: 0, deduction: 0 },
  { to: 80_000, rate: 10, deduction: 6_000 },
  { to: 100_000, rate: 20, deduction: 14_000 },
  { to: 180_000, rate: 34, deduction: 28_000 },
  { to: Number.POSITIVE_INFINITY, rate: 37, deduction: 33_400 },
];

const IR_2028: readonly IrBracket[] = [
  { to: 60_000, rate: 0, deduction: 0 },
  { to: 100_000, rate: 10, deduction: 6_000 },
  { to: 200_000, rate: 25, deduction: 21_000 },
  { to: Number.POSITIVE_INFINITY, rate: 37, deduction: 45_000 },
];

const IR_2029: readonly IrBracket[] = [
  { to: 60_000, rate: 0, deduction: 0 },
  { to: 130_000, rate: 10, deduction: 6_000 },
  { to: 200_000, rate: 20, deduction: 19_000 },
  { to: Number.POSITIVE_INFINITY, rate: 35, deduction: 49_000 },
];

const IR_2030: readonly IrBracket[] = [
  { to: 60_000, rate: 0, deduction: 0 },
  { to: 150_000, rate: 10, deduction: 6_000 },
  { to: 200_000, rate: 20, deduction: 21_000 },
  { to: Number.POSITIVE_INFINITY, rate: 30, deduction: 41_000 },
];

const IR_2031: readonly IrBracket[] = [
  { to: 60_000, rate: 0, deduction: 0 },
  { to: 150_000, rate: 10, deduction: 6_000 },
  { to: 500_000, rate: 20, deduction: 21_000 },
  { to: Number.POSITIVE_INFINITY, rate: 30, deduction: 71_000 },
];

const RULES_FROM_2027 = {
  professionalExpenseMode: "flat" as const,
  professionalExpenseRate: 0.45,
  professionalExpenseAnnualCap: 35_000,
  familyReductionAnnual: 700,
  familyReductionAnnualCap: 4_200,
  familyReductionMaxDependents: 6,
};

export function payrollYearFromPeriodDate(periodDate?: string | null): number {
  const raw = periodDate && /^\d{4}-\d{2}-\d{2}/.test(periodDate) ? periodDate.slice(0, 4) : "";
  const year = Number(raw);
  if (Number.isInteger(year) && year >= 2000 && year <= 2200) return year;
  return new Date().getUTCFullYear();
}

export function payrollRulesForYear(year: number): PayrollYearRules {
  if (year <= 2026) {
    return {
      year: 2026,
      label: "Référence 2026",
      professionalExpenseMode: "2026",
      professionalExpenseRate: MA_PAYROLL_2026.professionalExpenseFullRate,
      professionalExpenseAnnualCap: MA_PAYROLL_2026.professionalExpenseAnnualCap,
      familyReductionAnnual: MA_PAYROLL_2026.familyReductionMonthly * 12,
      familyReductionAnnualCap: MA_PAYROLL_2026.familyReductionMonthly * 12 * MA_PAYROLL_2026.familyReductionMaxDependents,
      familyReductionMaxDependents: MA_PAYROLL_2026.familyReductionMaxDependents,
      irBrackets: [
        { to: 40_000, rate: 0, deduction: 0 },
        { to: 60_000, rate: 10, deduction: 4_000 },
        { to: 80_000, rate: 20, deduction: 10_000 },
        { to: 100_000, rate: 30, deduction: 18_000 },
        { to: 180_000, rate: 34, deduction: 22_000 },
        { to: Number.POSITIVE_INFINITY, rate: 37, deduction: 27_400 },
      ],
    };
  }
  if (year === 2027) return { year, label: "Référence 2027", ...RULES_FROM_2027, irBrackets: IR_2027 };
  if (year === 2028) return { year, label: "Référence 2028", ...RULES_FROM_2027, irBrackets: IR_2028 };
  if (year === 2029) return { year, label: "Référence 2029", ...RULES_FROM_2027, irBrackets: IR_2029 };
  if (year === 2030) return { year, label: "Référence 2030", ...RULES_FROM_2027, irBrackets: IR_2030 };
  return { year, label: `Référence ${year}`, ...RULES_FROM_2027, irBrackets: IR_2031 };
}

export function annualIrFromTaxable(taxableAnnual: number, brackets: readonly IrBracket[]): number {
  const bracket = brackets.find((item) => taxableAnnual <= item.to) ?? brackets[brackets.length - 1];
  return roundMoney(Math.max(0, taxableAnnual * bracket.rate / 100 - bracket.deduction));
}

export function professionalExpenseAnnual(annualGross: number, rules: PayrollYearRules): number {
  if (rules.professionalExpenseMode === "2026") {
    return annualGross <= MA_PAYROLL_2026.professionalExpenseAnnualThreshold
      ? annualGross * MA_PAYROLL_2026.professionalExpenseFullRate
      : Math.min(annualGross * MA_PAYROLL_2026.professionalExpenseReducedRate, MA_PAYROLL_2026.professionalExpenseAnnualCap);
  }
  return Math.min(annualGross * rules.professionalExpenseRate, rules.professionalExpenseAnnualCap);
}

function calculatePayslipForRules(input: MoroccanPayslipInput, rules: PayrollYearRules) {
  const warnings = [
    `Simulation de référence ${rules.year}. Elle ne remplace pas le bulletin persisté (salaire de base seul) ni une déclaration CNSS.`,
  ];
  const baseSalary = roundMoney(Math.max(0, input.baseSalary));
  const years = input.hireDate ? completedYears(input.hireDate, input.periodDate ?? new Date().toISOString().slice(0, 10)) : 0;
  const seniorityPercent = seniorityRate(years);
  const seniorityBonus = roundMoney(baseSalary * seniorityPercent / 100);
  const bonuses = roundMoney(Math.max(0, input.bonuses ?? 0));
  const overtime = roundMoney(Math.max(0, input.overtimeAmount ?? 0));
  const indemnities = roundMoney(Math.max(0, input.indemnities ?? 0));
  const absence = roundMoney(Math.max(0, input.absenceDeduction ?? 0));
  const gross = roundMoney(baseSalary + seniorityBonus + bonuses + overtime + indemnities - absence);

  const cnssBase = cnssSocialContributionBase(gross);
  const cnssFamilyBase = cnssFamilyAllowanceBase(gross);
  const cnssEmployee = roundMoney(cnssBase * MA_PAYROLL_2026.cnssEmployeeRate / 100);
  const amoEmployee = roundMoney(gross * MA_PAYROLL_2026.amoEmployeeRate / 100);
  const annualGross = roundMoney(gross * 12);
  const professionalAnnual = professionalExpenseAnnual(annualGross, rules);
  const professionalExpense = roundMoney(professionalAnnual / 12);
  const taxableMonthly = roundMoney(Math.max(0, gross - cnssEmployee - amoEmployee - professionalExpense));
  const taxableAnnual = roundMoney(taxableMonthly * 12);
  const irBeforeFamily = roundMoney(annualIrFromTaxable(taxableAnnual, rules.irBrackets) / 12);
  const dependents = Math.min(rules.familyReductionMaxDependents, Math.max(0, Math.floor(input.dependents ?? 0)));
  const familyAnnual = Math.min(rules.familyReductionAnnualCap, dependents * rules.familyReductionAnnual);
  const familyReduction = roundMoney(Math.min(irBeforeFamily, familyAnnual / 12));
  const ir = roundMoney(irBeforeFamily - familyReduction);
  const advanceDeduction = roundMoney(Math.max(0, input.advanceDeduction ?? 0));
  const net = roundMoney(gross - cnssEmployee - amoEmployee - ir);
  const netToPay = roundMoney(net - advanceDeduction);

  const cnssEmployerSocial = roundMoney(cnssBase * MA_PAYROLL_2026.cnssEmployerSocialRate / 100);
  const cnssEmployerFamily = roundMoney(cnssFamilyBase * MA_PAYROLL_2026.cnssEmployerFamilyRate / 100);
  const trainingTax = roundMoney(gross * MA_PAYROLL_2026.trainingTaxRate / 100);
  const amoEmployer = roundMoney(gross * MA_PAYROLL_2026.amoEmployerRate / 100);
  const employerCost = roundMoney(gross + cnssEmployerSocial + cnssEmployerFamily + trainingTax + amoEmployer);

  return {
    dependents,
    baseSalary,
    seniorityYears: years,
    seniorityPercent,
    seniorityBonus,
    gross,
    cnssEmployee,
    amoEmployee,
    professionalExpense,
    taxableMonthly,
    ir,
    familyReduction,
    advanceDeduction,
    net,
    netToPay,
    cnssEmployerSocial,
    cnssEmployerFamily,
    trainingTax,
    amoEmployer,
    employerCost,
    warnings,
    rulesYear: rules.year,
  };
}

/** Calcule le bulletin avec les règles de l'année de la période de paie. */
export function calculateMoroccanPayslip(input: MoroccanPayslipInput) {
  const year = payrollYearFromPeriodDate(input.periodDate);
  if (year <= 2026) {
    const slip = calculateMoroccanPayslip2026(input);
    return { ...slip, rulesYear: 2026 };
  }
  return calculatePayslipForRules(input, payrollRulesForYear(year));
}

export function payrollScopeForYear(year: number): string {
  return year <= 2026 ? "reference_2026" : `reference_${year}`;
}
