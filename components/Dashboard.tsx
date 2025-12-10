import React, { useState, useMemo, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  Legend,
  ComposedChart,
  Cell,
} from 'recharts';
import { AgencyData, ProjectStatus, LeadStatus, Employee, Expense, MonthlyFinancialSummary } from '../types';
import { getAgencyInsights } from '../services/geminiService';
import { YearlyMonthSelector, useYearMonthNavigation } from './YearlyMonthSelector';
import { calculateEmployeeSalary, formatCLP } from '../services/salaryCalculator';
import { getPayrollSummary } from '../services/api';
import {
  Bot,
  TrendingUp,
  TrendingDown,
  Users,
  Wallet,
  Activity,
  DollarSign,
  Target,
  Building2,
  Receipt,
  PiggyBank,
  Percent,
  ArrowUpRight,
  ArrowDownRight,
  X,
  Repeat,
  Briefcase,
} from 'lucide-react';

type ModalType = 'ingresos' | 'gastos' | 'clientes' | 'proyectos' | 'pipeline' | null;

interface DashboardProps {
  data: AgencyData;
  ufValue: number;
  usdValue: number;
}

const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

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

export const Dashboard: React.FC<DashboardProps> = ({ data, ufValue, usdValue }) => {
  const [aiInsight, setAiInsight] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [payrollData, setPayrollData] = useState<{ totalEmployerCost: number; exists: boolean; status: string | null } | null>(null);
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const { selectedYear, selectedMonth, viewDate, handleMonthSelect, handleYearChange, getYearMonth } =
    useYearMonthNavigation();

  // Get current month for calculations
  const currentYearMonth = getYearMonth();
  const viewYear = selectedYear;
  const viewMonth = selectedMonth;

  // Load payroll data for the selected month
  useEffect(() => {
    const loadPayroll = async () => {
      try {
        const summary = await getPayrollSummary(currentYearMonth);
        setPayrollData(summary);
      } catch (error) {
        console.error('Error loading payroll:', error);
        setPayrollData(null);
      }
    };
    loadPayroll();
  }, [currentYearMonth]);

  // Helper: Check if client is active in a specific month based on billingSchedule
  const isClientActiveInMonth = (client: typeof data.clients[0], year: number, month: number): boolean => {
    const key = `${year}-${month}`;

    // Si el cliente tiene originalAmount = 0, es solo de proyectos (sin fee recurrente)
    if (client.originalAmount === 0) return false;

    const adjustment = client.billingSchedule?.[key];

    // Si tiene un ajuste explícito de NOT_APPLICABLE, no está activo este mes
    if (adjustment?.status === 'NOT_APPLICABLE') return false;

    // Si tiene cualquier otro estado en billingSchedule (FULL, PARTIAL, CUSTOM), está activo
    if (adjustment) return true;

    // Si no hay ajuste, verificar si el mes está dentro del rango del cliente
    const onboarding = new Date(client.onboardingDate);
    const monthStart = new Date(year, month, 1);
    const onboardingMonthStart = new Date(onboarding.getFullYear(), onboarding.getMonth(), 1);

    // Si el mes es anterior al onboarding, no estaba activo
    if (monthStart < onboardingMonthStart) return false;

    // Si el cliente está marcado como inactivo globalmente, verificar si hay datos históricos
    if (!client.isActive) {
      // Buscar el último mes con actividad en billingSchedule
      const scheduledMonths = Object.keys(client.billingSchedule || {})
        .filter(k => client.billingSchedule[k]?.status !== 'NOT_APPLICABLE')
        .map(k => {
          const [y, m] = k.split('-').map(Number);
          return new Date(y, m, 1);
        })
        .sort((a, b) => b.getTime() - a.getTime());

      if (scheduledMonths.length > 0) {
        const lastActiveMonth = scheduledMonths[0];
        // Si el mes consultado es posterior al último mes activo, no mostrar
        if (monthStart > lastActiveMonth) return false;
      }
    }

    return true;
  };

  // Calculate monthly financial metrics
  const monthlyMetrics = useMemo<MonthlyFinancialSummary>(() => {
    // --- INGRESOS ---
    // Recurring revenue from clients active this month (based on billingSchedule)
    const recurringRevenue = data.clients
      .filter((c) => isClientActiveInMonth(c, viewYear, viewMonth))
      .reduce((acc, client) => {
        const key = `${viewYear}-${viewMonth}`;
        const adjustment = client.billingSchedule?.[key];

        let fee = client.currency === 'UF' ? client.originalAmount * ufValue : client.monthlyFee;

        // Apply custom amount if set (monto real cobrado)
        if (adjustment?.status === 'CUSTOM' && adjustment.customAmount !== undefined) {
          fee = client.currency === 'UF' ? adjustment.customAmount * ufValue : adjustment.customAmount;
        }
        // Apply partial billing if applicable
        else if (adjustment?.status === 'PARTIAL' && adjustment.daysActive) {
          fee = (fee / 30) * adjustment.daysActive;
        }

        return acc + fee;
      }, 0);

    // Project revenue (payments expected this month)
    const projectRevenue = data.projects.reduce((acc, project) => {
      const payments = project.payments?.filter((p) => {
        if (!p.dueDate) return false;
        const payDate = new Date(p.dueDate);
        return payDate.getFullYear() === viewYear && payDate.getMonth() === viewMonth;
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

    // --- GASTOS ---
    // Fixed expenses (recurring) - considerando monthlySchedule
    const monthKey = `${viewYear}-${viewMonth}`; // monthKey usa month 0-indexed
    const fixedExpenses = (data.expenses || [])
      .filter((exp) => {
        if (!exp.isRecurring) return false;
        const startOk = !exp.startDate || new Date(exp.startDate) <= new Date(`${currentYearMonth}-28`);
        const endOk = !exp.endDate || new Date(exp.endDate) >= new Date(`${currentYearMonth}-01`);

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

    // Variable expenses this month
    const variableExpenses = (data.expenses || [])
      .filter((exp) => {
        if (exp.isRecurring) return false;
        const expDate = new Date(exp.expenseDate);
        return expDate.getFullYear() === viewYear && expDate.getMonth() === viewMonth;
      })
      .reduce((sum, exp) => sum + exp.amount, 0);

    // Payroll cost - Use historical data if available, otherwise calculate
    let payrollCost: number;
    let honorariosCost: number = 0;

    const activeEmployees = (data.employees || []).filter((e) => e.isActive);
    const empleados = activeEmployees.filter((e) => e.contractType !== 'HONORARIOS');
    const colaboradoresHonorarios = activeEmployees.filter((e) => e.contractType === 'HONORARIOS');

    // Calculate honorarios cost (monto bruto de boletas)
    honorariosCost = colaboradoresHonorarios.reduce((sum, emp) => sum + (emp.honorariosBruto || 0), 0);

    if (payrollData?.exists && payrollData.totalEmployerCost > 0) {
      // Use confirmed/paid payroll data
      payrollCost = payrollData.totalEmployerCost;
    } else {
      // Calculate projection from active employees (excluding honorarios)
      payrollCost = empleados.reduce((sum, emp) => {
        const calc = calculateEmployeeSalary(emp, ufValue);
        return sum + calc.totalEmployerCost;
      }, 0);
    }

    const totalExpenses = fixedExpenses + variableExpenses + payrollCost + honorariosCost;

    // --- MÉTRICAS ---
    const grossProfit = totalRevenue - totalExpenses;
    const profitMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

    return {
      month: currentYearMonth,
      recurringRevenue,
      projectRevenue,
      totalRevenue,
      fixedExpenses,
      variableExpenses,
      payrollCost,
      honorariosCost,
      totalExpenses,
      grossProfit,
      profitMargin,
      cashFlow: grossProfit,
    };
  }, [data, viewYear, viewMonth, ufValue, currentYearMonth, payrollData]);

  // Detailed breakdown data for modals
  const detailedBreakdown = useMemo(() => {
    const key = `${viewYear}-${viewMonth}`;

    // Recurring clients detail
    const recurringClients = data.clients
      .filter((c) => isClientActiveInMonth(c, viewYear, viewMonth))
      .map((client) => {
        const adjustment = client.billingSchedule?.[key];
        let fee = client.currency === 'UF' ? client.originalAmount * ufValue : client.monthlyFee;
        let status = 'Completo';

        if (adjustment?.status === 'CUSTOM' && adjustment.customAmount !== undefined) {
          fee = client.currency === 'UF' ? adjustment.customAmount * ufValue : adjustment.customAmount;
          status = 'Monto Custom';
        } else if (adjustment?.status === 'PARTIAL' && adjustment.daysActive) {
          fee = (fee / 30) * adjustment.daysActive;
          status = `Parcial (${adjustment.daysActive} días)`;
        }

        return {
          id: client.id,
          name: client.company,
          contact: client.name,
          amount: fee,
          currency: client.currency,
          originalAmount: adjustment?.customAmount || client.originalAmount,
          status,
        };
      })
      .sort((a, b) => b.amount - a.amount);

    // Projects with payments this month
    const projectPayments: { id: string; name: string; clientName: string; amount: number; percentage: number; currency: string; originalAmount: number }[] = [];
    data.projects.forEach((project) => {
      const payments = project.payments?.filter((p) => {
        if (!p.dueDate) return false;
        const payDate = new Date(p.dueDate);
        return payDate.getFullYear() === viewYear && payDate.getMonth() === viewMonth;
      });

      if (payments && payments.length > 0) {
        const client = data.clients.find((c) => c.id === project.clientId);
        payments.forEach((payment) => {
          const amt = project.currency === 'UF' ? payment.originalAmount * ufValue : payment.amount;
          projectPayments.push({
            id: project.id,
            name: project.name,
            clientName: client?.company || 'Sin cliente',
            amount: amt,
            percentage: payment.percentage,
            currency: project.currency,
            originalAmount: payment.originalAmount,
          });
        });
      }
    });
    projectPayments.sort((a, b) => b.amount - a.amount);

    // Expenses detail - considerando monthlySchedule
    const expenseMonthKey = `${viewYear}-${viewMonth}`; // monthKey usa month 0-indexed
    const fixedExpensesList = (data.expenses || [])
      .filter((exp) => {
        if (!exp.isRecurring) return false;
        const startOk = !exp.startDate || new Date(exp.startDate) <= new Date(`${currentYearMonth}-28`);
        const endOk = !exp.endDate || new Date(exp.endDate) >= new Date(`${currentYearMonth}-01`);

        // Si hay monthlySchedule, verificar si está activo
        if (exp.monthlySchedule && exp.monthlySchedule[expenseMonthKey]) {
          return startOk && endOk && exp.monthlySchedule[expenseMonthKey].isActive;
        }

        return startOk && endOk;
      })
      .map((exp) => {
        // Si tiene monthlySchedule con monto personalizado, usar ese monto
        const monthData = exp.monthlySchedule?.[expenseMonthKey];
        if (monthData && monthData.isActive) {
          return {
            ...exp,
            originalAmount: monthData.amount,
            amount: convertToCLP(monthData.amount, exp.currency, ufValue, usdValue),
            type: 'Fijo' as const,
          };
        }
        return { ...exp, type: 'Fijo' as const };
      });

    const variableExpensesList = (data.expenses || [])
      .filter((exp) => {
        if (exp.isRecurring) return false;
        const expDate = new Date(exp.expenseDate);
        return expDate.getFullYear() === viewYear && expDate.getMonth() === viewMonth;
      })
      .map((exp) => ({ ...exp, type: 'Variable' as const }));

    const allExpenses = [...fixedExpensesList, ...variableExpensesList].sort((a, b) => b.amount - a.amount);

    // Employees detail
    const activeEmployees = (data.employees || []).filter((e) => e.isActive);
    const empleadosDetail = activeEmployees
      .filter((e) => e.contractType !== 'HONORARIOS')
      .map((emp) => {
        const calc = calculateEmployeeSalary(emp, ufValue);
        return {
          id: emp.id,
          name: emp.name,
          position: emp.position,
          netSalary: calc.netSalary,
          employerCost: calc.totalEmployerCost,
          type: 'Nómina' as const,
        };
      });

    const honorariosDetail = activeEmployees
      .filter((e) => e.contractType === 'HONORARIOS')
      .map((emp) => ({
        id: emp.id,
        name: emp.name,
        position: emp.position,
        netSalary: emp.honorariosBruto || 0,
        employerCost: emp.honorariosBruto || 0,
        type: 'Honorarios' as const,
      }));

    // Active projects (not completed, not on hold)
    const activeProjectsList = data.projects
      .filter((p) => p.status !== ProjectStatus.COMPLETED && p.status !== ProjectStatus.ON_HOLD)
      .map((p) => {
        const client = data.clients.find((c) => c.id === p.clientId);
        const totalBudget = p.currency === 'UF' ? p.originalAmount * ufValue : p.budget;
        return {
          id: p.id,
          name: p.name,
          clientName: client?.company || 'Sin cliente',
          status: p.status,
          budget: totalBudget,
          currency: p.currency,
          originalAmount: p.originalAmount,
          dueDate: p.dueDate,
        };
      });

    // Pipeline (leads not won/lost)
    const pipelineLeads = data.leads
      .filter((l) => l.status !== LeadStatus.LOST && l.status !== LeadStatus.WON)
      .map((l) => {
        const value = l.currency === 'UF' ? (l.originalAmount || 0) * ufValue : l.estimatedValue;
        return {
          id: l.id,
          companyName: l.companyName,
          contactName: l.contactName,
          status: l.status,
          value,
          currency: l.currency,
          originalAmount: l.originalAmount,
          serviceInterest: l.serviceInterest,
        };
      })
      .sort((a, b) => b.value - a.value);

    return {
      recurringClients,
      projectPayments,
      allExpenses,
      empleadosDetail,
      honorariosDetail,
      activeProjectsList,
      pipelineLeads,
    };
  }, [data, viewYear, viewMonth, ufValue, currentYearMonth]);

  // Historical data for chart (last 6 months)
  const historicalData = useMemo(() => {
    const months: { month: string; label: string; ingresos: number; gastos: number; utilidad: number }[] = [];

    for (let i = 5; i >= 0; i--) {
      const date = new Date(viewYear, viewMonth - i, 1);
      const year = date.getFullYear();
      const month = date.getMonth();
      const yearMonth = `${year}-${String(month + 1).padStart(2, '0')}`;
      const label = date.toLocaleDateString('es-ES', { month: 'short' });

      // Use billingSchedule-based filtering for historical view
      const recurringRevenue = data.clients
        .filter((c) => isClientActiveInMonth(c, year, month))
        .reduce((acc, client) => {
          const key = `${year}-${month}`;
          const adjustment = client.billingSchedule?.[key];
          let fee = client.currency === 'UF' ? client.originalAmount * ufValue : client.monthlyFee;

          // Apply custom amount if set
          if (adjustment?.status === 'CUSTOM' && adjustment.customAmount !== undefined) {
            fee = client.currency === 'UF' ? adjustment.customAmount * ufValue : adjustment.customAmount;
          }
          // Apply partial billing if applicable
          else if (adjustment?.status === 'PARTIAL' && adjustment.daysActive) {
            fee = (fee / 30) * adjustment.daysActive;
          }

          return acc + fee;
        }, 0);

      const fixedExpenses = (data.expenses || [])
        .filter((exp) => exp.isRecurring)
        .reduce((sum, exp) => sum + exp.amount, 0);

      const activeEmployees = (data.employees || []).filter((e) => e.isActive);
      const empleados = activeEmployees.filter((e) => e.contractType !== 'HONORARIOS');
      const honorarios = activeEmployees.filter((e) => e.contractType === 'HONORARIOS');

      const payrollCost = empleados.reduce((sum, emp) => {
        const calc = calculateEmployeeSalary(emp, ufValue);
        return sum + calc.totalEmployerCost;
      }, 0);

      const honorariosCost = honorarios.reduce((sum, emp) => sum + (emp.honorariosBruto || 0), 0);

      const totalExpenses = fixedExpenses + payrollCost + honorariosCost;

      months.push({
        month: yearMonth,
        label: label.charAt(0).toUpperCase() + label.slice(1),
        ingresos: recurringRevenue,
        gastos: totalExpenses,
        utilidad: recurringRevenue - totalExpenses,
      });
    }

    return months;
  }, [data, viewYear, viewMonth, ufValue]);

  // Expense breakdown by category
  const expenseBreakdown = useMemo(() => {
    const breakdown: Record<string, number> = {
      'Nómina': monthlyMetrics.payrollCost,
    };

    // Add honorarios if exists
    if (monthlyMetrics.honorariosCost > 0) {
      breakdown['Honorarios'] = monthlyMetrics.honorariosCost;
    }

    breakdown['Gastos Fijos'] = monthlyMetrics.fixedExpenses;
    breakdown['Gastos Variables'] = monthlyMetrics.variableExpenses;

    return Object.entries(breakdown)
      .filter(([_, value]) => value > 0)
      .map(([name, value]) => ({ name, value }));
  }, [monthlyMetrics]);

  // Legacy metrics for backward compatibility
  // Count clients active in the selected month based on billingSchedule
  const activeClients = data.clients.filter((c) => isClientActiveInMonth(c, viewYear, viewMonth));
  const activeProjects = data.projects.filter(
    (p) => p.status !== ProjectStatus.COMPLETED && p.status !== ProjectStatus.ON_HOLD
  ).length;
  const pipelineValue = data.leads
    .filter((l) => l.status !== LeadStatus.LOST && l.status !== LeadStatus.WON)
    .reduce((acc, l) => {
      const value = l.currency === 'UF' ? (l.originalAmount || 0) * ufValue : l.estimatedValue;
      return acc + value;
    }, 0);
  const leadsInPipeline = data.leads.filter(
    (l) => l.status !== LeadStatus.LOST && l.status !== LeadStatus.WON
  ).length;

  const handleGetInsight = async () => {
    setLoadingAi(true);
    const result = await getAgencyInsights(
      data,
      'Dame un resumen ejecutivo. Enfócate en la salud del pipeline de ventas y si tenemos suficientes leads para crecer.'
    );
    setAiInsight(result);
    setLoadingAi(false);
  };

  const isProfit = monthlyMetrics.grossProfit >= 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Resumen Financiero</h1>
          <p className="text-slate-500">
            Vista de {viewDate.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}
          </p>
        </div>
      </div>

      {/* Year/Month Selector */}
      <YearlyMonthSelector
        data={data}
        ufValue={ufValue}
        usdValue={usdValue}
        selectedYear={selectedYear}
        selectedMonth={selectedMonth}
        onMonthSelect={handleMonthSelect}
        onYearChange={handleYearChange}
      />

      {/* Executive Summary - Hero Section */}
      <div className={`rounded-2xl p-6 border-2 ${
        monthlyMetrics.profitMargin >= 25 ? 'bg-gradient-to-br from-emerald-50 to-teal-50 border-emerald-200' :
        monthlyMetrics.profitMargin >= 10 ? 'bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200' :
        monthlyMetrics.profitMargin >= 0 ? 'bg-gradient-to-br from-orange-50 to-amber-50 border-orange-200' :
        'bg-gradient-to-br from-red-50 to-rose-50 border-red-200'
      }`}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          {/* Left: Big number */}
          <div className="flex items-center gap-6">
            <div className={`w-20 h-20 rounded-2xl flex items-center justify-center ${
              isProfit ? 'bg-emerald-500' : 'bg-red-500'
            }`}>
              {isProfit ? (
                <ArrowUpRight size={40} className="text-white" />
              ) : (
                <ArrowDownRight size={40} className="text-white" />
              )}
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 uppercase tracking-wide">Utilidad del Mes</p>
              <p className={`text-4xl font-bold ${isProfit ? 'text-emerald-600' : 'text-red-600'}`}>
                {formatCLP(Math.abs(monthlyMetrics.grossProfit))}
              </p>
              <p className={`text-sm ${isProfit ? 'text-emerald-600' : 'text-red-600'}`}>
                {isProfit ? '+' : '-'}{Math.abs(monthlyMetrics.profitMargin).toFixed(1)}% de margen
              </p>
            </div>
          </div>

          {/* Center: Quick breakdown */}
          <div className="flex-1 grid grid-cols-2 lg:grid-cols-4 gap-4 lg:px-8">
            <div className="text-center lg:text-left">
              <p className="text-xs text-slate-500 uppercase tracking-wide">Ingresos</p>
              <p className="text-xl font-bold text-slate-800">{formatCLP(monthlyMetrics.totalRevenue)}</p>
              <div className="flex items-center gap-1 justify-center lg:justify-start">
                <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
                <span className="text-[10px] text-slate-500">{formatCLP(monthlyMetrics.recurringRevenue)} recurrente</span>
              </div>
            </div>
            <div className="text-center lg:text-left">
              <p className="text-xs text-slate-500 uppercase tracking-wide">Gastos</p>
              <p className="text-xl font-bold text-slate-800">{formatCLP(monthlyMetrics.totalExpenses)}</p>
              <div className="flex items-center gap-1 justify-center lg:justify-start">
                <div className="w-2 h-2 rounded-full bg-red-400"></div>
                <span className="text-[10px] text-slate-500">{formatCLP(monthlyMetrics.payrollCost)} nómina</span>
              </div>
            </div>
            <div className="text-center lg:text-left">
              <p className="text-xs text-slate-500 uppercase tracking-wide">Clientes</p>
              <p className="text-xl font-bold text-slate-800">{activeClients.length}</p>
              <span className="text-[10px] text-slate-500">activos este mes</span>
            </div>
            <div className="text-center lg:text-left">
              <p className="text-xs text-slate-500 uppercase tracking-wide">Proyectos</p>
              <p className="text-xl font-bold text-slate-800">{formatCLP(monthlyMetrics.projectRevenue)}</p>
              <span className="text-[10px] text-slate-500">facturados este mes</span>
            </div>
          </div>

          {/* Right: Health indicator */}
          <div className="flex flex-col items-center lg:items-end">
            <div className={`px-4 py-2 rounded-full text-sm font-bold ${
              monthlyMetrics.profitMargin >= 25 ? 'bg-emerald-500 text-white' :
              monthlyMetrics.profitMargin >= 10 ? 'bg-amber-500 text-white' :
              monthlyMetrics.profitMargin >= 0 ? 'bg-orange-500 text-white' :
              'bg-red-500 text-white'
            }`}>
              {monthlyMetrics.profitMargin >= 25 ? 'Excelente' :
               monthlyMetrics.profitMargin >= 10 ? 'Saludable' :
               monthlyMetrics.profitMargin >= 0 ? 'Ajustado' :
               'En Rojo'}
            </div>
            <p className="text-[10px] text-slate-500 mt-1 text-center lg:text-right">
              {monthlyMetrics.profitMargin >= 25 ? 'Margen sobre 25%' :
               monthlyMetrics.profitMargin >= 10 ? 'Margen entre 10-25%' :
               monthlyMetrics.profitMargin >= 0 ? 'Margen bajo 10%' :
               'Operando a pérdida'}
            </p>
          </div>
        </div>
      </div>

      {/* Financial Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <FinancialCard
          icon={<TrendingUp className="text-emerald-500" />}
          label="Ingresos"
          value={formatCLP(monthlyMetrics.totalRevenue)}
          detail={`${formatCLP(monthlyMetrics.recurringRevenue)} recurrente + ${formatCLP(monthlyMetrics.projectRevenue)} proyectos`}
          trend="up"
          onClick={() => setActiveModal('ingresos')}
        />
        <FinancialCard
          icon={<TrendingDown className="text-red-500" />}
          label="Gastos Totales"
          value={formatCLP(monthlyMetrics.totalExpenses)}
          detail={`Nómina: ${formatCLP(monthlyMetrics.payrollCost)}${monthlyMetrics.honorariosCost > 0 ? ` + Hon: ${formatCLP(monthlyMetrics.honorariosCost)}` : ''}`}
          trend="down"
          onClick={() => setActiveModal('gastos')}
        />
        <FinancialCard
          icon={<PiggyBank className={isProfit ? 'text-emerald-500' : 'text-red-500'} />}
          label="Utilidad"
          value={formatCLP(monthlyMetrics.grossProfit)}
          detail={isProfit ? 'Resultado positivo' : 'Resultado negativo'}
          trend={isProfit ? 'up' : 'down'}
          highlight={true}
        />
        <FinancialCard
          icon={<Percent className={monthlyMetrics.profitMargin >= 20 ? 'text-emerald-500' : 'text-amber-500'} />}
          label="Margen"
          value={`${monthlyMetrics.profitMargin.toFixed(1)}%`}
          detail={monthlyMetrics.profitMargin >= 20 ? 'Saludable' : 'Puede mejorar'}
          trend={monthlyMetrics.profitMargin >= 20 ? 'up' : 'neutral'}
        />
      </div>

      {/* Secondary Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          icon={<Users className="text-blue-500" />}
          label="Clientes Activos"
          value={activeClients.length.toString()}
          subtext="En cartera"
          onClick={() => setActiveModal('clientes')}
        />
        <StatCard
          icon={<Activity className="text-indigo-500" />}
          label="Proyectos Activos"
          value={activeProjects.toString()}
          subtext="En curso"
          onClick={() => setActiveModal('proyectos')}
        />
        <StatCard
          icon={<DollarSign className="text-amber-500" />}
          label="Pipeline"
          value={formatCLP(pipelineValue)}
          subtext={`${leadsInPipeline} cotizaciones`}
          onClick={() => setActiveModal('pipeline')}
        />
        <StatCard
          icon={<Building2 className="text-slate-500" />}
          label="Equipo"
          value={(data.employees || []).filter((e) => e.isActive).length.toString()}
          subtext={(() => {
            const active = (data.employees || []).filter((e) => e.isActive);
            const empleados = active.filter((e) => e.contractType !== 'HONORARIOS').length;
            const honorarios = active.filter((e) => e.contractType === 'HONORARIOS').length;
            if (honorarios > 0) {
              return `${empleados} nómina + ${honorarios} honorarios`;
            }
            return 'Activos en nómina';
          })()}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue vs Expenses Trend */}
        <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <h3 className="text-lg font-semibold mb-4 text-slate-800 flex items-center gap-2">
            <TrendingUp size={20} /> Ingresos vs Gastos (6 meses)
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={historicalData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) => `$${(value / 1000000).toFixed(1)}M`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: 'none',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                  }}
                  formatter={(value: number) => [formatCLP(value), '']}
                />
                <Legend />
                <Bar dataKey="ingresos" name="Ingresos" fill="#10b981" radius={[4, 4, 0, 0]} barSize={30} />
                <Bar dataKey="gastos" name="Gastos" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={30} />
                <Line
                  type="monotone"
                  dataKey="utilidad"
                  name="Utilidad"
                  stroke="#6366f1"
                  strokeWidth={3}
                  dot={{ fill: '#6366f1', strokeWidth: 2 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Expense Breakdown Pie */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <h3 className="text-lg font-semibold mb-4 text-slate-800 flex items-center gap-2">
            <Receipt size={20} /> Distribución de Gastos
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={expenseBreakdown} layout="vertical">
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" width={100} fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: 'none',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                  }}
                  formatter={(value: number) => [formatCLP(value), '']}
                />
                <Bar dataKey="value" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={24}>
                  {expenseBreakdown.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 space-y-2">
            {expenseBreakdown.map((item, index) => (
              <div key={item.name} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: COLORS[index % COLORS.length] }}
                  />
                  <span className="text-slate-600">{item.name}</span>
                </div>
                <span className="font-medium text-slate-800">{formatCLP(item.value)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* AI Assistant Section */}
      <div className="bg-gradient-to-r from-indigo-50 to-purple-50 p-6 rounded-xl border border-indigo-100">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h3 className="text-lg font-semibold text-indigo-900 flex items-center gap-2">
              <Bot className="text-indigo-600" /> Consultor IA
            </h3>
            <p className="text-sm text-indigo-700 mt-1">
              Obtén un análisis estratégico de tu pipeline y operaciones.
            </p>
          </div>
          <button
            onClick={handleGetInsight}
            disabled={loadingAi}
            className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loadingAi ? 'Analizando...' : 'Analizar Agencia'}
          </button>
        </div>

        {aiInsight && (
          <div className="bg-white p-4 rounded-lg border border-indigo-100 text-slate-700 text-sm leading-relaxed prose prose-sm max-w-none">
            <pre className="whitespace-pre-wrap font-sans">{aiInsight}</pre>
          </div>
        )}
      </div>

      {/* Detail Modals */}
      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[85vh] overflow-hidden animate-fade-in">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50">
              <h3 className="text-lg font-bold text-slate-800">
                {activeModal === 'ingresos' && 'Detalle de Ingresos'}
                {activeModal === 'gastos' && 'Detalle de Gastos'}
                {activeModal === 'clientes' && 'Clientes Activos'}
                {activeModal === 'proyectos' && 'Proyectos Activos'}
                {activeModal === 'pipeline' && 'Pipeline de Ventas'}
              </h3>
              <button onClick={() => setActiveModal(null)} className="p-2 hover:bg-slate-200 rounded-lg transition">
                <X size={20} className="text-slate-500" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-4 overflow-y-auto max-h-[calc(85vh-60px)]">
              {/* INGRESOS */}
              {activeModal === 'ingresos' && (
                <div className="space-y-6">
                  {/* Recurrentes */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <Repeat size={16} className="text-emerald-600" />
                      <h4 className="font-semibold text-slate-700">Ingresos Recurrentes</h4>
                      <span className="ml-auto text-sm font-bold text-emerald-600">{formatCLP(monthlyMetrics.recurringRevenue)}</span>
                    </div>
                    <div className="space-y-2">
                      {detailedBreakdown.recurringClients.length > 0 ? detailedBreakdown.recurringClients.map((client) => (
                        <div key={client.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                          <div>
                            <p className="font-medium text-slate-800">{client.name}</p>
                            <p className="text-xs text-slate-500">{client.contact} - {client.status}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-mono font-bold text-slate-800">{formatCLP(client.amount)}</p>
                            {client.currency === 'UF' && (
                              <p className="text-xs text-slate-400">{client.originalAmount} UF</p>
                            )}
                          </div>
                        </div>
                      )) : (
                        <p className="text-sm text-slate-400 italic p-3">Sin clientes recurrentes este mes</p>
                      )}
                    </div>
                  </div>

                  {/* Proyectos */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <Briefcase size={16} className="text-amber-600" />
                      <h4 className="font-semibold text-slate-700">Pagos de Proyectos</h4>
                      <span className="ml-auto text-sm font-bold text-amber-600">{formatCLP(monthlyMetrics.projectRevenue)}</span>
                    </div>
                    <div className="space-y-2">
                      {detailedBreakdown.projectPayments.length > 0 ? detailedBreakdown.projectPayments.map((payment, idx) => (
                        <div key={`${payment.id}-${idx}`} className="flex items-center justify-between p-3 bg-amber-50 rounded-lg">
                          <div>
                            <p className="font-medium text-slate-800">{payment.name}</p>
                            <p className="text-xs text-slate-500">{payment.clientName} - {payment.percentage}% del proyecto</p>
                          </div>
                          <div className="text-right">
                            <p className="font-mono font-bold text-slate-800">{formatCLP(payment.amount)}</p>
                            {payment.currency === 'UF' && (
                              <p className="text-xs text-slate-400">{payment.originalAmount} UF</p>
                            )}
                          </div>
                        </div>
                      )) : (
                        <p className="text-sm text-slate-400 italic p-3">Sin pagos de proyectos este mes</p>
                      )}
                    </div>
                  </div>

                  {/* Total */}
                  <div className="border-t pt-4 flex justify-between items-center">
                    <span className="text-lg font-bold text-slate-700">TOTAL INGRESOS</span>
                    <span className="text-xl font-bold text-emerald-600">{formatCLP(monthlyMetrics.totalRevenue)}</span>
                  </div>
                </div>
              )}

              {/* GASTOS */}
              {activeModal === 'gastos' && (
                <div className="space-y-6">
                  {/* Nómina */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <Users size={16} className="text-indigo-600" />
                      <h4 className="font-semibold text-slate-700">Nómina (Costo Empleador)</h4>
                      <span className="ml-auto text-sm font-bold text-indigo-600">{formatCLP(monthlyMetrics.payrollCost)}</span>
                    </div>
                    <div className="space-y-2">
                      {detailedBreakdown.empleadosDetail.map((emp) => (
                        <div key={emp.id} className="flex items-center justify-between p-3 bg-indigo-50 rounded-lg">
                          <div>
                            <p className="font-medium text-slate-800">{emp.name}</p>
                            <p className="text-xs text-slate-500">{emp.position}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-mono font-bold text-slate-800">{formatCLP(emp.employerCost)}</p>
                            <p className="text-xs text-slate-400">Líquido: {formatCLP(emp.netSalary)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Honorarios */}
                  {monthlyMetrics.honorariosCost > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <Receipt size={16} className="text-purple-600" />
                        <h4 className="font-semibold text-slate-700">Honorarios</h4>
                        <span className="ml-auto text-sm font-bold text-purple-600">{formatCLP(monthlyMetrics.honorariosCost)}</span>
                      </div>
                      <div className="space-y-2">
                        {detailedBreakdown.honorariosDetail.map((emp) => (
                          <div key={emp.id} className="flex items-center justify-between p-3 bg-purple-50 rounded-lg">
                            <div>
                              <p className="font-medium text-slate-800">{emp.name}</p>
                              <p className="text-xs text-slate-500">{emp.position}</p>
                            </div>
                            <p className="font-mono font-bold text-slate-800">{formatCLP(emp.employerCost)}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Gastos Operativos */}
                  {detailedBreakdown.allExpenses.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <Receipt size={16} className="text-red-600" />
                        <h4 className="font-semibold text-slate-700">Gastos Operativos</h4>
                        <span className="ml-auto text-sm font-bold text-red-600">{formatCLP(monthlyMetrics.fixedExpenses + monthlyMetrics.variableExpenses)}</span>
                      </div>
                      <div className="space-y-2">
                        {detailedBreakdown.allExpenses.map((exp) => (
                          <div key={exp.id} className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                            <div>
                              <p className="font-medium text-slate-800">{exp.name}</p>
                              <p className="text-xs text-slate-500">{exp.category} - {exp.type}</p>
                            </div>
                            <p className="font-mono font-bold text-slate-800">{formatCLP(exp.amount)}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Total */}
                  <div className="border-t pt-4 flex justify-between items-center">
                    <span className="text-lg font-bold text-slate-700">TOTAL GASTOS</span>
                    <span className="text-xl font-bold text-red-600">{formatCLP(monthlyMetrics.totalExpenses)}</span>
                  </div>
                </div>
              )}

              {/* CLIENTES ACTIVOS */}
              {activeModal === 'clientes' && (
                <div className="space-y-2">
                  {activeClients.length > 0 ? activeClients.map((client) => {
                    const fee = client.currency === 'UF' ? client.originalAmount * ufValue : client.monthlyFee;
                    return (
                      <div key={client.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                        <div>
                          <p className="font-medium text-slate-800">{client.company}</p>
                          <p className="text-xs text-slate-500">{client.name} - {client.email}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-bold text-slate-800">{formatCLP(fee)}/mes</p>
                          {client.currency === 'UF' && (
                            <p className="text-xs text-slate-400">{client.originalAmount} UF</p>
                          )}
                        </div>
                      </div>
                    );
                  }) : (
                    <p className="text-sm text-slate-400 italic p-3 text-center">Sin clientes activos este mes</p>
                  )}
                </div>
              )}

              {/* PROYECTOS ACTIVOS */}
              {activeModal === 'proyectos' && (
                <div className="space-y-2">
                  {detailedBreakdown.activeProjectsList.length > 0 ? detailedBreakdown.activeProjectsList.map((project) => (
                    <div key={project.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                      <div>
                        <p className="font-medium text-slate-800">{project.name}</p>
                        <p className="text-xs text-slate-500">{project.clientName}</p>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                          project.status === ProjectStatus.IN_PROGRESS ? 'bg-blue-100 text-blue-700' :
                          project.status === ProjectStatus.REVIEW ? 'bg-amber-100 text-amber-700' :
                          'bg-slate-100 text-slate-600'
                        }`}>
                          {project.status}
                        </span>
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-bold text-slate-800">{formatCLP(project.budget)}</p>
                        {project.currency === 'UF' && (
                          <p className="text-xs text-slate-400">{project.originalAmount} UF</p>
                        )}
                        <p className="text-xs text-slate-400">Entrega: {new Date(project.dueDate).toLocaleDateString('es-CL')}</p>
                      </div>
                    </div>
                  )) : (
                    <p className="text-sm text-slate-400 italic p-3 text-center">Sin proyectos activos</p>
                  )}
                </div>
              )}

              {/* PIPELINE */}
              {activeModal === 'pipeline' && (
                <div className="space-y-2">
                  {detailedBreakdown.pipelineLeads.length > 0 ? detailedBreakdown.pipelineLeads.map((lead) => (
                    <div key={lead.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                      <div>
                        <p className="font-medium text-slate-800">{lead.companyName}</p>
                        <p className="text-xs text-slate-500">{lead.contactName} - {lead.serviceInterest}</p>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                          lead.status === LeadStatus.NEW ? 'bg-blue-100 text-blue-700' :
                          lead.status === LeadStatus.CONTACTED ? 'bg-cyan-100 text-cyan-700' :
                          lead.status === LeadStatus.PROPOSAL ? 'bg-amber-100 text-amber-700' :
                          lead.status === LeadStatus.NEGOTIATION ? 'bg-purple-100 text-purple-700' :
                          'bg-slate-100 text-slate-600'
                        }`}>
                          {lead.status}
                        </span>
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-bold text-slate-800">{formatCLP(lead.value)}</p>
                        {lead.currency === 'UF' && (
                          <p className="text-xs text-slate-400">{lead.originalAmount} UF</p>
                        )}
                      </div>
                    </div>
                  )) : (
                    <p className="text-sm text-slate-400 italic p-3 text-center">Sin leads en pipeline</p>
                  )}

                  {/* Total Pipeline */}
                  {detailedBreakdown.pipelineLeads.length > 0 && (
                    <div className="border-t pt-4 flex justify-between items-center mt-4">
                      <span className="text-lg font-bold text-slate-700">TOTAL PIPELINE</span>
                      <span className="text-xl font-bold text-amber-600">{formatCLP(pipelineValue)}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const FinancialCard = ({
  icon,
  label,
  value,
  detail,
  trend,
  highlight,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
  trend: 'up' | 'down' | 'neutral';
  highlight?: boolean;
  onClick?: () => void;
}) => (
  <div
    onClick={onClick}
    className={`p-5 rounded-xl shadow-sm border transition-all ${
      highlight
        ? trend === 'up'
          ? 'bg-emerald-50 border-emerald-200'
          : 'bg-red-50 border-red-200'
        : 'bg-white border-slate-200'
    } ${onClick ? 'cursor-pointer hover:shadow-md hover:scale-[1.02]' : ''}`}
  >
    <div className="flex items-center justify-between mb-3">
      <div className="p-2 bg-white rounded-lg shadow-sm">{icon}</div>
      {trend === 'up' && <ArrowUpRight size={20} className="text-emerald-500" />}
      {trend === 'down' && <ArrowDownRight size={20} className="text-red-500" />}
    </div>
    <p className="text-sm font-medium text-slate-500 uppercase tracking-wide">{label}</p>
    <p className={`text-2xl font-bold mt-1 ${highlight && trend === 'down' ? 'text-red-600' : 'text-slate-900'}`}>
      {value}
    </p>
    <p className="text-xs text-slate-400 mt-1">{detail}</p>
    {onClick && <p className="text-[10px] text-indigo-500 mt-2 font-medium">Click para ver detalle</p>}
  </div>
);

const StatCard = ({
  icon,
  label,
  value,
  subtext,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  subtext: string;
  onClick?: () => void;
}) => (
  <div
    onClick={onClick}
    className={`bg-white p-4 rounded-xl shadow-sm border border-slate-200 transition-all ${onClick ? 'cursor-pointer hover:shadow-md hover:border-indigo-200' : ''}`}
  >
    <div className="flex items-center gap-3">
      <div className="p-2 bg-slate-50 rounded-lg">{icon}</div>
      <div>
        <p className="text-xs font-medium text-slate-500 uppercase">{label}</p>
        <p className="text-lg font-bold text-slate-900">{value}</p>
        <p className="text-xs text-slate-400">{subtext}</p>
      </div>
    </div>
    {onClick && <p className="text-[10px] text-indigo-500 mt-2 font-medium text-center">Ver detalle</p>}
  </div>
);
