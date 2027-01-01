import { ModulePage } from "@/components/erp/module-page";
import { PageHeader } from "@/components/erp/page-header";
import { MoneyDisplay } from "@/components/erp/money-display";
import { Table, Td, Th } from "@/components/ui/table";
import { listHrEmployees } from "@/lib/hr/hr";
import { calculateMoroccanPayslip, payrollRulesForYear, payrollYearFromPeriodDate } from "@/lib/hr/ma-payroll";
import { MA_PAYROLL_2026 } from "@/lib/hr/ma-payroll-2026";

export const dynamic = "force-dynamic";

export default async function PayrollReferencePage({ searchParams }: { searchParams?: Promise<{ periode?: string }> }) {
  const query = searchParams ? await searchParams : {};
  const today = new Date().toISOString().slice(0, 10);
  const periodDate = query.periode && /^\d{4}-\d{2}-\d{2}$/.test(query.periode) ? query.periode : today;
  const year = payrollYearFromPeriodDate(periodDate);
  const rules = payrollRulesForYear(year);
  const employees = await listHrEmployees();
  const rows = employees.map((employee) => ({
    name: employee.full_name,
    slip: calculateMoroccanPayslip({
      baseSalary: Number(employee.base_salary ?? 0),
      hireDate: employee.hire_date,
      periodDate,
    }),
  }));
  const expenseLabel = rules.professionalExpenseMode === "2026"
    ? "frais professionnels 35 % / 25 %"
    : `frais professionnels ${Math.round(rules.professionalExpenseRate * 100)} %, plafond ${rules.professionalExpenseAnnualCap.toLocaleString("fr-MA")} MAD`;
  return (
    <ModulePage>
      <PageHeader title={`Bulletin de référence ${rules.year}`} description={`CNSS salarié 4,48 % et prestations patronales 8,98 % plafonnées à 6 000 MAD, allocations familiales patronales 6,40 % sur le brut, AMO 2,26 %, ${expenseLabel}, barème IR de ${rules.year} et prime d'ancienneté. Simulation non déclarée à la CNSS.`} />
      <p className="text-sm text-[var(--muted)]">Période simulée : {periodDate}. Plafond CNSS {MA_PAYROLL_2026.cnssMonthlyCeiling.toLocaleString("fr-MA")} MAD pour les prestations sociales uniquement. Les allocations familiales de 6,40 % portent sur le salaire brut soumis à cotisation. Charges de famille : {rules.familyReductionAnnual.toLocaleString("fr-MA")} MAD par personne et par an, plafond {rules.familyReductionAnnualCap.toLocaleString("fr-MA")} MAD. Le bulletin enregistré par la paie préparatoire reste limité au salaire de base. L’affichage d’un bulletin déjà enregistré reprend les montants stockés, sans recalcul.</p>
      <div className="mt-4 overflow-x-auto">
        <Table className="min-w-[960px]">
          <thead><tr><Th>Salarié</Th><Th className="text-right">Base</Th><Th className="text-right">Ancienneté</Th><Th className="text-right">CNSS</Th><Th className="text-right">AMO</Th><Th className="text-right">IR</Th><Th className="text-right">Net</Th><Th className="text-right">Coût employeur</Th></tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><Td colSpan={8}>Aucun salarié.</Td></tr> : rows.map((row) => (
              <tr key={row.name}>
                <Td>{row.name}</Td>
                <Td className="text-right"><MoneyDisplay value={row.slip.baseSalary} /></Td>
                <Td className="text-right">{row.slip.seniorityPercent} %</Td>
                <Td className="text-right"><MoneyDisplay value={row.slip.cnssEmployee} /></Td>
                <Td className="text-right"><MoneyDisplay value={row.slip.amoEmployee} /></Td>
                <Td className="text-right"><MoneyDisplay value={row.slip.ir} /></Td>
                <Td className="text-right"><MoneyDisplay value={row.slip.net} /></Td>
                <Td className="text-right"><MoneyDisplay value={row.slip.employerCost} /></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </ModulePage>
  );
}
