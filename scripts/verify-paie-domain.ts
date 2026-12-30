import assert from "node:assert/strict";
import { calculateMoroccanPayslip2026, cnssFamilyAllowanceBase, cnssSocialContributionBase } from "../src/lib/hr/ma-payroll-2026";
import { calculatePayslip } from "../src/lib/hr/payroll-engine";
import {
  annualIrFromTaxable,
  calculateMoroccanPayslip,
  payrollRulesForYear,
  professionalExpenseAnnual,
} from "../src/lib/hr/ma-payroll";
import { payrollSettingsAreCustom, payrollReference2026Settings } from "../src/lib/hr/payroll-reference";
import { payslipAmountsLocked } from "../src/lib/hr/payslip-lifecycle";
import { buildPreparatoryBds } from "../src/lib/hr/bds";
import { buildEtat9421 } from "../src/lib/hr/etat-9421";
import { acquiredLeaveDays, leaveBalance } from "../src/lib/hr/leave-balance";

const sample = { baseSalary: 6000, hireDate: "2020-01-01", dependents: 2 };

const december2026 = calculateMoroccanPayslip({ ...sample, periodDate: "2026-12-01" });
const historical2026 = calculateMoroccanPayslip2026({ ...sample, periodDate: "2026-12-01" });
assert.equal(december2026.gross, historical2026.gross);
assert.equal(december2026.cnssEmployee, historical2026.cnssEmployee);
assert.equal(december2026.amoEmployee, historical2026.amoEmployee);
assert.equal(december2026.professionalExpense, historical2026.professionalExpense);
assert.equal(december2026.taxableMonthly, historical2026.taxableMonthly);
assert.equal(december2026.familyReduction, historical2026.familyReduction);
assert.equal(december2026.ir, historical2026.ir);
assert.equal(december2026.net, historical2026.net);
assert.equal(december2026.netToPay, historical2026.netToPay);
assert.equal(december2026.employerCost, historical2026.employerCost);

const january2027 = calculateMoroccanPayslip({ ...sample, periodDate: "2027-01-01" });
assert.equal(january2027.rulesYear, 2027);
assert.notEqual(january2027.ir, december2026.ir);
assert.notEqual(january2027.net, december2026.net);
assert.ok(january2027.professionalExpense > december2026.professionalExpense);
assert.ok(january2027.net > december2026.net);

const rules2027 = payrollRulesForYear(2027);
assert.equal(annualIrFromTaxable(60_000, rules2027.irBrackets), 0);
assert.equal(annualIrFromTaxable(60_001, rules2027.irBrackets), 0.1);
assert.equal(annualIrFromTaxable(80_000, rules2027.irBrackets), 2_000);
assert.equal(annualIrFromTaxable(80_001, rules2027.irBrackets), 2_000.2);
assert.equal(annualIrFromTaxable(100_000, rules2027.irBrackets), 6_000);
assert.equal(annualIrFromTaxable(100_001, rules2027.irBrackets), 6_000.34);
assert.equal(annualIrFromTaxable(180_000, rules2027.irBrackets), 33_200);
assert.equal(annualIrFromTaxable(180_001, rules2027.irBrackets), 33_200.37);

assert.equal(professionalExpenseAnnual(70_000, rules2027), 31_500);
assert.equal(professionalExpenseAnnual(80_000, rules2027), 35_000);
assert.equal(professionalExpenseAnnual(200_000, rules2027), 35_000);

const cappedExpense = calculateMoroccanPayslip({ baseSalary: 20_000, hireDate: "2026-01-01", periodDate: "2027-01-01" });
assert.equal(cappedExpense.professionalExpense, 2_916.67);

const sixDependents = calculateMoroccanPayslip({ baseSalary: 20_000, hireDate: "2020-01-01", periodDate: "2027-01-01", dependents: 6 });
const sevenDependents = calculateMoroccanPayslip({ baseSalary: 20_000, hireDate: "2020-01-01", periodDate: "2027-01-01", dependents: 7 });
assert.equal(sixDependents.dependents, 6);
assert.equal(sevenDependents.dependents, 6);
assert.equal(sixDependents.familyReduction, sevenDependents.familyReduction);
assert.equal(sixDependents.familyReduction, 350);
assert.equal(calculateMoroccanPayslip({ baseSalary: 20_000, hireDate: "2020-01-01", periodDate: "2027-01-01", dependents: 1 }).familyReduction, 58.33);

assert.equal(payslipAmountsLocked("validated"), true);
assert.equal(payslipAmountsLocked("paid"), true);
assert.equal(payslipAmountsLocked("calculated"), false);

const reference = payrollReference2026Settings("org");
assert.equal(payrollSettingsAreCustom(reference, 2026), false);
assert.equal(payrollSettingsAreCustom({ ...reference, cnss_employee_rate: 3.5 }, 2026), true);
assert.equal(payrollSettingsAreCustom({ ir_brackets: [{ from: 0, to: null, rate: 12, deduction: 0 }] }, 2026), true);

const base = calculateMoroccanPayslip2026({ baseSalary: 6000, hireDate: "2020-01-01", periodDate: "2026-11-01" });
assert.equal(base.cnssEmployee, 268.8);
assert.ok(base.seniorityBonus > 0);
assert.equal(base.netToPay, base.net);
const withAdvance = calculateMoroccanPayslip2026({ baseSalary: 6000, advanceDeduction: 500, hireDate: "2024-01-01", periodDate: "2026-11-01" });
assert.equal(withAdvance.netToPay, Math.round((withAdvance.net - 500) * 100) / 100);

const bds = buildPreparatoryBds("202611", [{ cnssNumber: "123", lastName: "Alami", firstName: "Sara", days: 26, gross: 8000, capped: 6000 }]);
assert.match(bds, /^BDS;PREPARATOIRE/);
assert.match(bds, /SAL;123;Alami;Sara;26;8000.00;6000.00/);
assert.match(bds, /FIN;1/);

const etat = buildEtat9421(2026, [{ employeeNumber: "E1", fullName: "Sara Alami", cin: "AB123", taxable: 50000, irWithheld: 1200, dependents: 2 }]);
assert.match(etat, /ETAT9421;PREPARATOIRE;ANNEE;2026/);
assert.match(etat, /50000.00;1200.00;2/);

assert.equal(acquiredLeaveDays(12), 18);
assert.deepEqual(leaveBalance(12, 6), { acquired: 18, taken: 6, remaining: 12 });

const familyCases = [
  { baseSalary: 5000, family: 320, employee: 224, social: 449 },
  { baseSalary: 6000, family: 384, employee: 268.8, social: 538.8 },
  { baseSalary: 11000, family: 704, employee: 268.8, social: 538.8 },
] as const;
const expectedNet = {
  "2026-12-01": { 5000: 4663, 6000: 5579.37, 11000: 9662.82 },
  "2027-01-01": { 5000: 4663, 6000: 5595.6, 11000: 10136.08 },
} as const;

for (const periodDate of ["2026-12-01", "2027-01-01"] as const) {
  for (const item of familyCases) {
    const slip = calculateMoroccanPayslip({
      baseSalary: item.baseSalary,
      hireDate: "2026-06-01",
      periodDate,
      dependents: 0,
    });
    assert.equal(slip.gross, item.baseSalary);
    assert.equal(cnssSocialContributionBase(slip.gross), Math.min(item.baseSalary, 6000));
    assert.equal(cnssFamilyAllowanceBase(slip.gross), item.baseSalary);
    assert.equal(slip.cnssEmployee, item.employee);
    assert.equal(slip.cnssEmployerSocial, item.social);
    assert.equal(slip.cnssEmployerFamily, item.family);
    assert.equal(slip.net, expectedNet[periodDate][item.baseSalary]);
    assert.equal(slip.netToPay, slip.net);
    if (periodDate === "2026-12-01") {
      const historical = calculateMoroccanPayslip2026({
        baseSalary: item.baseSalary,
        hireDate: "2026-06-01",
        periodDate,
        dependents: 0,
      });
      assert.equal(historical.cnssEmployerFamily, item.family);
      assert.equal(historical.net, slip.net);
      assert.equal(historical.ir, slip.ir);
    }
  }
}

assert.equal(calculateMoroccanPayslip({ baseSalary: 11000, hireDate: "2026-06-01", periodDate: "2026-12-01" }).cnssEmployerFamily, 704);
assert.notEqual(calculateMoroccanPayslip({ baseSalary: 11000, hireDate: "2026-06-01", periodDate: "2026-12-01" }).cnssEmployerFamily, 384);

const legalEngine = calculatePayslip(
  { id: "legal", base_salary: 11000 },
  {
    cnss_enabled: true,
    amo_enabled: true,
    ir_enabled: false,
    cnss_employee_rate: 4.48,
    cnss_employer_rate: 15.38,
    amo_employee_rate: 2.26,
    amo_employer_rate: 4.11,
    cnss_monthly_ceiling: 6000,
    ir_brackets: [],
  },
);
assert.equal(legalEngine.cnssEmployee, 268.8);
assert.equal(legalEngine.cnssEmployer, 1242.8);
assert.equal(legalEngine.netSalary, 11000 - 268.8 - 248.6);

const customEngine = calculatePayslip(
  { id: "custom", base_salary: 11000 },
  {
    cnss_enabled: true,
    amo_enabled: false,
    ir_enabled: false,
    cnss_employee_rate: 4,
    cnss_employer_rate: 10,
    amo_employee_rate: 0,
    amo_employer_rate: 0,
    cnss_monthly_ceiling: 6000,
    ir_brackets: [],
  },
);
assert.equal(customEngine.cnssEmployer, 600);

console.log("Paie : bulletin 2026 inchangé, règles 2027, seuils IR, plafonds, allocations familiales non plafonnées et bulletin verrouillé vérifiés.");
