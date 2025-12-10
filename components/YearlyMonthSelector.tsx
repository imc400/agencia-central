import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AgencyData, Client } from '../types';
import { calculateEmployeeSalary } from '../services/salaryCalculator';

interface MonthData {
  month: number;
  year: number;
  label: string;
  shortLabel: string;
  revenue: number;
  expenses: number;
  margin: number; // percentage
}

interface YearlyMonthSelectorProps {
  data: AgencyData;
  ufValue: number;
  usdValue: number;
  selectedYear: number;
  selectedMonth: number;
  onMonthSelect: (year: number, month: number) => void;
  onYearChange: (year: number) => void;
}

// Helper function to convert any currency to CLP
const convertToCLP = (amount: number, currency: string, ufValue: number, usdValue: number): number => {
  switch (currency) {
    case 'UF':
      return amount * ufValue;
    case 'USD':
      return amount * usdValue;
    default:
      return amount;
  }
};

// Helper to check if client is active in a specific month
const isClientActiveInMonth = (client: Client, year: number, month: number): boolean => {
  const key = `${year}-${month}`;

  if (client.originalAmount === 0) return false;

  const adjustment = client.billingSchedule?.[key];

  if (adjustment?.status === 'NOT_APPLICABLE') return false;
  if (adjustment) return true;

  const onboarding = new Date(client.onboardingDate);
  const monthStart = new Date(year, month, 1);
  const onboardingMonthStart = new Date(onboarding.getFullYear(), onboarding.getMonth(), 1);

  if (monthStart < onboardingMonthStart) return false;

  if (!client.isActive) {
    const scheduledMonths = Object.keys(client.billingSchedule || {})
      .filter(k => client.billingSchedule[k]?.status !== 'NOT_APPLICABLE')
      .map(k => {
        const [y, m] = k.split('-').map(Number);
        return new Date(y, m, 1);
      })
      .sort((a, b) => b.getTime() - a.getTime());

    if (scheduledMonths.length > 0) {
      const lastActiveMonth = scheduledMonths[0];
      if (monthStart > lastActiveMonth) return false;
    }
  }

  return true;
};

const MONTH_NAMES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export const YearlyMonthSelector: React.FC<YearlyMonthSelectorProps> = ({
  data,
  ufValue,
  usdValue,
  selectedYear,
  selectedMonth,
  onMonthSelect,
  onYearChange,
}) => {
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();

  // Calculate metrics for all 12 months of the selected year
  const monthsData = useMemo<MonthData[]>(() => {
    return Array.from({ length: 12 }, (_, monthIndex) => {
      const year = selectedYear;
      const month = monthIndex;

      // Recurring revenue
      const recurringRevenue = data.clients
        .filter((c) => isClientActiveInMonth(c, year, month))
        .reduce((acc, client) => {
          const key = `${year}-${month}`;
          const adjustment = client.billingSchedule?.[key];
          let fee = client.currency === 'UF' ? client.originalAmount * ufValue : client.monthlyFee;

          if (adjustment?.status === 'CUSTOM' && adjustment.customAmount !== undefined) {
            fee = client.currency === 'UF' ? adjustment.customAmount * ufValue : adjustment.customAmount;
          } else if (adjustment?.status === 'PARTIAL' && adjustment.daysActive) {
            fee = (fee / 30) * adjustment.daysActive;
          }

          return acc + fee;
        }, 0);

      // Project revenue
      const projectRevenue = data.projects.reduce((acc, project) => {
        const payments = project.payments?.filter((p) => {
          if (!p.dueDate) return false;
          const payDate = new Date(p.dueDate);
          return payDate.getFullYear() === year && payDate.getMonth() === month;
        });

        if (payments && payments.length > 0) {
          const projectAmount = payments.reduce((sum, p) => {
            const amt = project.currency === 'UF' ? p.originalAmount * ufValue : p.amount;
            return sum + amt;
          }, 0);
          return acc + projectAmount;
        }
        return acc;
      }, 0);

      const totalRevenue = recurringRevenue + projectRevenue;

      // Fixed expenses - considerando monthlySchedule
      const yearMonth = `${year}-${String(month + 1).padStart(2, '0')}`;
      const monthKey = `${year}-${month}`; // monthKey usa month 0-indexed
      const fixedExpenses = (data.expenses || [])
        .filter((exp) => {
          if (!exp.isRecurring) return false;
          const startOk = !exp.startDate || new Date(exp.startDate) <= new Date(`${yearMonth}-28`);
          const endOk = !exp.endDate || new Date(exp.endDate) >= new Date(`${yearMonth}-01`);

          // Si hay monthlySchedule, verificar si está activo
          if (exp.monthlySchedule && exp.monthlySchedule[monthKey]) {
            return startOk && endOk && exp.monthlySchedule[monthKey].isActive;
          }

          return startOk && endOk;
        })
        .reduce((sum, exp) => {
          // Si tiene monthlySchedule, usar los datos de ese mes
          const monthData = exp.monthlySchedule?.[monthKey];
          if (monthData && monthData.isActive) {
            // Si tiene amountCLP guardado con tipo de cambio histórico, usarlo directamente
            if (monthData.amountCLP && monthData.exchangeRate) {
              return sum + monthData.amountCLP;
            }
            // Si no hay TC histórico, convertir con TC actual
            return sum + convertToCLP(monthData.amount, exp.currency, ufValue, usdValue);
          }
          return sum + exp.amount;
        }, 0);

      // Variable expenses
      const variableExpenses = (data.expenses || [])
        .filter((exp) => {
          if (exp.isRecurring) return false;
          const expDate = new Date(exp.expenseDate);
          return expDate.getFullYear() === year && expDate.getMonth() === month;
        })
        .reduce((sum, exp) => sum + exp.amount, 0);

      // Payroll
      const activeEmployees = (data.employees || []).filter((e) => e.isActive);
      const empleados = activeEmployees.filter((e) => e.contractType !== 'HONORARIOS');
      const honorarios = activeEmployees.filter((e) => e.contractType === 'HONORARIOS');

      const payrollCost = empleados.reduce((sum, emp) => {
        const calc = calculateEmployeeSalary(emp, ufValue);
        return sum + calc.totalEmployerCost;
      }, 0);

      const honorariosCost = honorarios.reduce((sum, emp) => sum + (emp.honorariosBruto || 0), 0);

      const totalExpenses = fixedExpenses + variableExpenses + payrollCost + honorariosCost;

      const grossProfit = totalRevenue - totalExpenses;
      const margin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

      return {
        month,
        year,
        label: MONTH_NAMES[month],
        shortLabel: MONTH_NAMES[month].substring(0, 1),
        revenue: totalRevenue,
        expenses: totalExpenses,
        margin,
      };
    });
  }, [data, selectedYear, ufValue, usdValue]);

  // Get color based on margin
  const getMarginColor = (margin: number, isFuture: boolean): string => {
    if (isFuture) return 'bg-slate-100 text-slate-400 border-slate-200';
    if (margin >= 30) return 'bg-emerald-500 text-white border-emerald-600';
    if (margin >= 20) return 'bg-emerald-400 text-white border-emerald-500';
    if (margin >= 10) return 'bg-amber-400 text-white border-amber-500';
    if (margin >= 0) return 'bg-amber-500 text-white border-amber-600';
    if (margin >= -10) return 'bg-red-400 text-white border-red-500';
    return 'bg-red-500 text-white border-red-600';
  };

  const isFutureMonth = (year: number, month: number): boolean => {
    if (year > currentYear) return true;
    if (year === currentYear && month > currentMonth) return true;
    return false;
  };

  const isSelected = (month: number): boolean => {
    return selectedYear === selectedYear && selectedMonth === month;
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
      {/* Year selector */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={() => onYearChange(selectedYear - 1)}
          className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 transition"
        >
          <ChevronLeft size={20} />
        </button>
        <h3 className="text-lg font-bold text-slate-800">{selectedYear}</h3>
        <button
          onClick={() => onYearChange(selectedYear + 1)}
          className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 transition"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {/* Months grid */}
      <div className="grid grid-cols-12 gap-1">
        {monthsData.map((monthData) => {
          const future = isFutureMonth(monthData.year, monthData.month);
          const selected = isSelected(monthData.month);
          const colorClass = getMarginColor(monthData.margin, future);

          return (
            <button
              key={monthData.month}
              onClick={() => onMonthSelect(selectedYear, monthData.month)}
              className={`
                relative p-2 rounded-lg border-2 transition-all text-center
                ${colorClass}
                ${selected ? 'ring-2 ring-indigo-500 ring-offset-2 scale-105' : ''}
                ${!future ? 'hover:scale-105 hover:shadow-md cursor-pointer' : 'cursor-default'}
              `}
              title={`${MONTH_NAMES[monthData.month]} ${selectedYear}: ${future ? 'Futuro' : `Margen ${monthData.margin.toFixed(1)}%`}`}
            >
              <span className="text-xs font-bold block">{monthData.label}</span>
              {!future && (
                <span className="text-[10px] opacity-90 block mt-0.5">
                  {monthData.margin > 0 ? '+' : ''}{monthData.margin.toFixed(0)}%
                </span>
              )}
              {/* Current month indicator */}
              {selectedYear === currentYear && monthData.month === currentMonth && (
                <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-indigo-600 rounded-full border-2 border-white" />
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 mt-4 text-xs">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-emerald-500" />
          <span className="text-slate-500">&gt;20%</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-amber-400" />
          <span className="text-slate-500">10-20%</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-amber-500" />
          <span className="text-slate-500">0-10%</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-red-500" />
          <span className="text-slate-500">&lt;0%</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-slate-200" />
          <span className="text-slate-500">Futuro</span>
        </div>
      </div>
    </div>
  );
};

// Hook for year/month navigation
export function useYearMonthNavigation(initialDate: Date = new Date()) {
  const [selectedYear, setSelectedYear] = React.useState(initialDate.getFullYear());
  const [selectedMonth, setSelectedMonth] = React.useState(initialDate.getMonth());

  const handleMonthSelect = (year: number, month: number) => {
    setSelectedYear(year);
    setSelectedMonth(month);
  };

  const handleYearChange = (year: number) => {
    setSelectedYear(year);
  };

  const getYearMonth = () => {
    return `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
  };

  const viewDate = new Date(selectedYear, selectedMonth, 1);

  return {
    selectedYear,
    selectedMonth,
    viewDate,
    handleMonthSelect,
    handleYearChange,
    getYearMonth,
  };
}
