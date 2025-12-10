import React, { useState, useMemo } from 'react';
import {
  Expense,
  ExpenseCategory,
  ExpenseType,
  EXPENSE_CATEGORIES,
  Currency,
  ExpenseMonthlyAdjustment,
} from '../types';
import { MonthNavigator, useMonthNavigation } from './MonthNavigator';
import { formatCLP } from '../services/salaryCalculator';
import { getHistoricalUsdValue, getHistoricalUfValue } from '../services/api';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  Cloud,
  Building2,
  Zap,
  Megaphone,
  Monitor,
  Calculator,
  Scale,
  Receipt,
  Landmark,
  MoreHorizontal,
  Repeat,
  Calendar,
  DollarSign,
  TrendingDown,
  Filter,
  ChevronLeft,
  ChevronRight,
  Check,
  XCircle,
  CalendarDays,
  FileText,
  Loader2,
} from 'lucide-react';

interface ExpenseManagerProps {
  expenses: Expense[];
  ufValue: number;
  usdValue: number;
  onAddExpense: (expense: Expense) => void;
  onUpdateExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
}

const generateId = () => `exp_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

const CATEGORY_ICONS: Record<ExpenseCategory, React.ElementType> = {
  SOFTWARE: Cloud,
  ARRIENDO: Building2,
  SERVICIOS_BASICOS: Zap,
  MARKETING: Megaphone,
  EQUIPAMIENTO: Monitor,
  CONTABILIDAD: Calculator,
  LEGAL: Scale,
  IMPUESTOS: Receipt,
  BANCARIOS: Landmark,
  OTROS: MoreHorizontal,
};

const DEFAULT_EXPENSE: Omit<Expense, 'id'> = {
  name: '',
  description: '',
  amount: 0,
  originalAmount: 0,
  currency: 'CLP',
  category: 'OTROS',
  expenseType: 'VARIABLE',
  expenseDate: new Date().toISOString().split('T')[0],
  isRecurring: false,
  recurrenceDay: 1,
  monthlySchedule: {},
};

const MONTH_NAMES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MONTH_NAMES_FULL = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

// Helper function to convert any currency to CLP
const convertToCLP = (amount: number, currency: Currency, ufValue: number, usdValue: number): number => {
  switch (currency) {
    case 'UF':
      return amount * ufValue;
    case 'USD':
      return amount * usdValue;
    default:
      return amount;
  }
};

export const ExpenseManager: React.FC<ExpenseManagerProps> = ({
  expenses,
  ufValue,
  usdValue,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
}) => {
  const { viewDate, handlePrevMonth, handleNextMonth, handleToday, getYearMonth } =
    useMonthNavigation();

  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState<ExpenseCategory | 'ALL'>('ALL');
  const [filterType, setFilterType] = useState<ExpenseType | 'ALL'>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [formData, setFormData] = useState<Omit<Expense, 'id'>>(DEFAULT_EXPENSE);

  // Vista: 'month' = gastos del mes, 'all' = todos los gastos fijos
  const [viewMode, setViewMode] = useState<'month' | 'all'>('month');

  // Estado para calendario de gastos recurrentes
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [scheduleYear, setScheduleYear] = useState(new Date().getFullYear());
  const [monthlySchedule, setMonthlySchedule] = useState<Record<string, ExpenseMonthlyAdjustment>>({});
  const [editingMonth, setEditingMonth] = useState<string | null>(null);
  const [editingMonthAmount, setEditingMonthAmount] = useState<number>(0);

  // Estado para registro de factura con fecha específica
  const [invoiceEditMonth, setInvoiceEditMonth] = useState<string | null>(null);
  const [invoiceDate, setInvoiceDate] = useState<string>('');
  const [invoiceNumber, setInvoiceNumber] = useState<string>('');
  const [invoiceAmount, setInvoiceAmount] = useState<number>(0);
  const [loadingExchangeRate, setLoadingExchangeRate] = useState(false);
  const [fetchedExchangeRate, setFetchedExchangeRate] = useState<number | null>(null);

  // Get expenses for current month (including recurring with monthly adjustments)
  const monthExpenses = useMemo(() => {
    const yearMonth = getYearMonth();
    const [year, month] = yearMonth.split('-').map(Number);
    const monthKey = `${year}-${month - 1}`; // monthKey usa month 0-indexed

    // Filter variable expenses from this month
    const variableExpenses = expenses.filter((exp) => {
      if (exp.isRecurring) return false;
      const expDate = new Date(exp.expenseDate);
      return expDate.getFullYear() === year && expDate.getMonth() + 1 === month;
    });

    // Get recurring expenses active this month (considering monthlySchedule)
    const recurringExpenses = expenses
      .filter((exp) => {
        if (!exp.isRecurring) return false;
        const startOk = !exp.startDate || new Date(exp.startDate) <= new Date(`${yearMonth}-28`);
        const endOk = !exp.endDate || new Date(exp.endDate) >= new Date(`${yearMonth}-01`);

        // Si hay un monthlySchedule, verificar si está activo este mes
        if (exp.monthlySchedule && exp.monthlySchedule[monthKey]) {
          return startOk && endOk && exp.monthlySchedule[monthKey].isActive;
        }

        return startOk && endOk;
      })
      .map((exp) => {
        // Si tiene monthlySchedule, usar los datos de ese mes
        const monthData = exp.monthlySchedule?.[monthKey];
        if (monthData) {
          // Si tiene amountCLP guardado (con tipo de cambio histórico), usarlo directamente
          if (monthData.amountCLP && monthData.exchangeRate) {
            return {
              ...exp,
              originalAmount: monthData.amount,
              amount: monthData.amountCLP,
            };
          }
          // Si tiene monto diferente pero sin TC histórico, convertir con TC actual
          if (monthData.amount !== exp.originalAmount) {
            return {
              ...exp,
              originalAmount: monthData.amount,
              amount: convertToCLP(monthData.amount, exp.currency, ufValue, usdValue),
            };
          }
        }
        return exp;
      });

    return [...variableExpenses, ...recurringExpenses];
  }, [expenses, getYearMonth, ufValue, usdValue]);

  // Get ALL recurring expenses (for "all" view mode)
  const allRecurringExpenses = useMemo(() => {
    return expenses.filter((exp) => exp.isRecurring);
  }, [expenses]);

  // Calculate totals
  const totals = useMemo(() => {
    const fixed = monthExpenses
      .filter((e) => e.isRecurring)
      .reduce((sum, e) => sum + e.amount, 0);
    const variable = monthExpenses
      .filter((e) => !e.isRecurring)
      .reduce((sum, e) => sum + e.amount, 0);

    return { fixed, variable, total: fixed + variable };
  }, [monthExpenses]);

  // Filtered expenses for display
  const filteredExpenses = useMemo(() => {
    // En modo 'all' mostramos todos los gastos fijos, en modo 'month' mostramos los del mes
    const baseExpenses = viewMode === 'all' ? allRecurringExpenses : monthExpenses;

    return baseExpenses
      .filter((exp) =>
        exp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        exp.provider?.toLowerCase().includes(searchTerm.toLowerCase())
      )
      .filter((exp) => filterCategory === 'ALL' || exp.category === filterCategory)
      .filter((exp) => {
        // En modo 'all' no filtramos por tipo (solo hay fijos)
        if (viewMode === 'all') return true;
        if (filterType === 'ALL') return true;
        return filterType === 'FIXED' ? exp.isRecurring : !exp.isRecurring;
      })
      .sort((a, b) => {
        // Sort recurring first, then by date
        if (a.isRecurring !== b.isRecurring) return a.isRecurring ? -1 : 1;
        return new Date(b.expenseDate).getTime() - new Date(a.expenseDate).getTime();
      });
  }, [monthExpenses, allRecurringExpenses, viewMode, searchTerm, filterCategory, filterType]);

  // Group expenses by category for summary
  const expensesByCategory = useMemo(() => {
    const grouped: Record<ExpenseCategory, number> = {} as Record<ExpenseCategory, number>;
    Object.keys(EXPENSE_CATEGORIES).forEach((cat) => {
      grouped[cat as ExpenseCategory] = 0;
    });

    monthExpenses.forEach((exp) => {
      grouped[exp.category] = (grouped[exp.category] || 0) + exp.amount;
    });

    return Object.entries(grouped)
      .filter(([_, amount]) => amount > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [monthExpenses]);

  // Generar meses del período de vigencia para el calendario
  const getScheduleMonths = useMemo(() => {
    if (!formData.startDate) return [];

    const start = new Date(formData.startDate + 'T12:00:00');
    const end = formData.endDate ? new Date(formData.endDate + 'T12:00:00') : new Date();

    // Si no hay fecha de fin, mostrar hasta diciembre del año actual + 1
    const endYear = formData.endDate ? end.getFullYear() : new Date().getFullYear() + 1;
    const endMonth = formData.endDate ? end.getMonth() : 11;

    const months: { year: number; month: number; key: string }[] = [];

    let currentYear = start.getFullYear();
    let currentMonth = start.getMonth();

    while (
      currentYear < endYear ||
      (currentYear === endYear && currentMonth <= endMonth)
    ) {
      months.push({
        year: currentYear,
        month: currentMonth,
        key: `${currentYear}-${currentMonth}`,
      });

      currentMonth++;
      if (currentMonth > 11) {
        currentMonth = 0;
        currentYear++;
      }
    }

    return months;
  }, [formData.startDate, formData.endDate]);

  // Abrir modal de calendario
  const handleOpenScheduleModal = () => {
    // Inicializar el schedule con los valores existentes o crear nuevos
    const schedule: Record<string, ExpenseMonthlyAdjustment> = { ...formData.monthlySchedule };

    // Para cada mes en el período, asegurar que tenga una entrada
    getScheduleMonths.forEach(({ key }) => {
      if (!schedule[key]) {
        schedule[key] = {
          amount: formData.originalAmount,
          amountCLP: convertToCLP(formData.originalAmount, formData.currency, ufValue, usdValue),
          isActive: true,
        };
      }
    });

    setMonthlySchedule(schedule);
    setScheduleYear(formData.startDate ? new Date(formData.startDate + 'T12:00:00').getFullYear() : new Date().getFullYear());
    setIsScheduleModalOpen(true);
  };

  // Toggle mes activo/inactivo
  const handleToggleMonthActive = (key: string) => {
    setMonthlySchedule((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        isActive: !prev[key]?.isActive,
      },
    }));
  };

  // Editar monto de un mes específico
  const handleEditMonthAmount = (key: string) => {
    const current = monthlySchedule[key];
    setEditingMonth(key);
    setEditingMonthAmount(current?.amount || formData.originalAmount);
  };

  // Guardar monto editado
  const handleSaveMonthAmount = () => {
    if (!editingMonth) return;

    setMonthlySchedule((prev) => ({
      ...prev,
      [editingMonth]: {
        ...prev[editingMonth],
        amount: editingMonthAmount,
        amountCLP: convertToCLP(editingMonthAmount, formData.currency, ufValue, usdValue),
        isActive: true,
      },
    }));
    setEditingMonth(null);
  };

  // Abrir editor de factura para un mes
  const handleOpenInvoiceEdit = (monthKey: string) => {
    const [year, month] = monthKey.split('-').map(Number);
    const monthData = monthlySchedule[monthKey];

    setInvoiceEditMonth(monthKey);
    setInvoiceDate(monthData?.invoiceDate || '');
    setInvoiceNumber(monthData?.invoiceNumber || '');
    setInvoiceAmount(monthData?.amount || formData.originalAmount);
    setFetchedExchangeRate(monthData?.exchangeRate || null);
  };

  // Buscar tipo de cambio histórico cuando cambia la fecha
  const handleFetchExchangeRate = async (date: string) => {
    if (!date || formData.currency === 'CLP') {
      setFetchedExchangeRate(null);
      return;
    }

    setLoadingExchangeRate(true);
    try {
      let rate: number;
      if (formData.currency === 'USD') {
        rate = await getHistoricalUsdValue(date);
      } else {
        rate = await getHistoricalUfValue(date);
      }
      setFetchedExchangeRate(rate);
    } catch (error) {
      console.error('Error fetching historical rate:', error);
      // Fallback al valor actual
      setFetchedExchangeRate(formData.currency === 'USD' ? usdValue : ufValue);
    } finally {
      setLoadingExchangeRate(false);
    }
  };

  // Guardar datos de factura del mes
  const handleSaveInvoice = () => {
    if (!invoiceEditMonth) return;

    const exchangeRateToUse = fetchedExchangeRate || (formData.currency === 'USD' ? usdValue : ufValue);
    const amountCLP = formData.currency === 'CLP'
      ? invoiceAmount
      : invoiceAmount * exchangeRateToUse;

    setMonthlySchedule((prev) => ({
      ...prev,
      [invoiceEditMonth]: {
        ...prev[invoiceEditMonth],
        amount: invoiceAmount,
        amountCLP: amountCLP,
        isActive: true,
        invoiceDate: invoiceDate || undefined,
        invoiceNumber: invoiceNumber || undefined,
        exchangeRate: formData.currency !== 'CLP' ? exchangeRateToUse : undefined,
        exchangeRateDate: invoiceDate || undefined,
      },
    }));

    // Limpiar estado
    setInvoiceEditMonth(null);
    setInvoiceDate('');
    setInvoiceNumber('');
    setInvoiceAmount(0);
    setFetchedExchangeRate(null);
  };

  // Cancelar edición de factura
  const handleCancelInvoiceEdit = () => {
    setInvoiceEditMonth(null);
    setInvoiceDate('');
    setInvoiceNumber('');
    setInvoiceAmount(0);
    setFetchedExchangeRate(null);
  };

  // Aplicar monto base a todos los meses
  const handleApplyBaseToAll = () => {
    const updated: Record<string, ExpenseMonthlyAdjustment> = {};
    getScheduleMonths.forEach(({ key }) => {
      updated[key] = {
        amount: formData.originalAmount,
        amountCLP: convertToCLP(formData.originalAmount, formData.currency, ufValue, usdValue),
        isActive: monthlySchedule[key]?.isActive ?? true,
        note: monthlySchedule[key]?.note,
      };
    });
    setMonthlySchedule(updated);
  };

  // Guardar el schedule y cerrar modal
  const handleSaveSchedule = () => {
    setFormData((prev) => ({
      ...prev,
      monthlySchedule: monthlySchedule,
    }));
    setIsScheduleModalOpen(false);
  };

  const handleOpenModal = (expense?: Expense) => {
    if (expense) {
      setEditingExpense(expense);
      setFormData({ ...expense, monthlySchedule: expense.monthlySchedule || {} });
    } else {
      setEditingExpense(null);
      setFormData({
        ...DEFAULT_EXPENSE,
        expenseDate: new Date().toISOString().split('T')[0],
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingExpense(null);
    setFormData(DEFAULT_EXPENSE);
  };

  const handleCurrencyChange = (currency: Currency) => {
    setFormData((prev) => {
      const newAmount = convertToCLP(prev.originalAmount, currency, ufValue, usdValue);
      return { ...prev, currency, amount: newAmount };
    });
  };

  const handleAmountChange = (originalAmount: number) => {
    const amount = convertToCLP(originalAmount, formData.currency, ufValue, usdValue);
    setFormData((prev) => ({ ...prev, originalAmount, amount }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Calculate final amount in CLP
    const finalAmount = convertToCLP(formData.originalAmount, formData.currency, ufValue, usdValue);

    const expenseData = {
      ...formData,
      amount: finalAmount,
      isRecurring: formData.expenseType === 'FIXED',
    };

    if (editingExpense) {
      onUpdateExpense({ ...editingExpense, ...expenseData });
    } else {
      onAddExpense({ ...expenseData, id: generateId() } as Expense);
    }
    handleCloseModal();
  };

  const handleDelete = (id: string) => {
    if (window.confirm('¿Estás seguro de eliminar este gasto?')) {
      onDeleteExpense(id);
    }
  };

  const getCategoryIcon = (category: ExpenseCategory) => {
    const Icon = CATEGORY_ICONS[category];
    return Icon ? <Icon size={16} /> : <MoreHorizontal size={16} />;
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Gastos</h1>
          <p className="text-slate-500">Gastos fijos y variables de la empresa</p>
        </div>

        <div className="flex items-center gap-4">
          {/* Toggle de vista */}
          <div className="flex bg-slate-100 rounded-lg p-1">
            <button
              onClick={() => setViewMode('month')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition ${
                viewMode === 'month'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              Del Mes
            </button>
            <button
              onClick={() => setViewMode('all')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition flex items-center gap-2 ${
                viewMode === 'all'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              Todos los Fijos
              <span className="px-1.5 py-0.5 bg-indigo-100 text-indigo-600 text-xs rounded-full">
                {allRecurringExpenses.length}
              </span>
            </button>
          </div>

          {/* Month Navigator solo en modo 'month' */}
          {viewMode === 'month' && (
            <MonthNavigator
              viewDate={viewDate}
              onPrevMonth={handlePrevMonth}
              onNextMonth={handleNextMonth}
              onToday={handleToday}
            />
          )}
        </div>
      </div>

      {/* Summary Cards - Solo en modo 'month' */}
      {viewMode === 'month' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2 text-slate-500 text-sm">
              <Repeat size={16} className="text-indigo-600" />
              <span>Gastos Fijos</span>
            </div>
            <p className="text-2xl font-bold text-indigo-600 mt-1">{formatCLP(totals.fixed)}</p>
            <p className="text-xs text-slate-400 mt-1">
              {monthExpenses.filter((e) => e.isRecurring).length} gastos recurrentes
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2 text-slate-500 text-sm">
              <TrendingDown size={16} className="text-orange-500" />
              <span>Gastos Variables</span>
            </div>
            <p className="text-2xl font-bold text-orange-500 mt-1">{formatCLP(totals.variable)}</p>
            <p className="text-xs text-slate-400 mt-1">
              {monthExpenses.filter((e) => !e.isRecurring).length} gastos del mes
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2 text-slate-500 text-sm">
              <DollarSign size={16} className="text-red-500" />
              <span>Total del Mes</span>
            </div>
            <p className="text-2xl font-bold text-red-500 mt-1">{formatCLP(totals.total)}</p>
            <p className="text-xs text-slate-400 mt-1">{monthExpenses.length} gastos en total</p>
          </div>
        </div>
      )}

      {/* Info banner para modo 'all' */}
      {viewMode === 'all' && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4">
          <div className="flex items-start gap-3">
            <Repeat size={20} className="text-indigo-600 mt-0.5" />
            <div>
              <h3 className="font-medium text-indigo-800">Todos los Gastos Fijos</h3>
              <p className="text-sm text-indigo-600 mt-1">
                Aquí puedes ver y editar todos los gastos recurrentes, incluyendo los que ya terminaron o los que aún no han comenzado.
                Haz clic en editar para configurar el monto por mes.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Category Breakdown - Solo en modo 'month' */}
      {viewMode === 'month' && expensesByCategory.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Distribución por Categoría</h3>
          <div className="flex flex-wrap gap-3">
            {expensesByCategory.map(([category, amount]) => {
              const catInfo = EXPENSE_CATEGORIES[category as ExpenseCategory];
              return (
                <div
                  key={category}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-100"
                >
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center"
                    style={{ backgroundColor: `${catInfo.color}20` }}
                  >
                    <span style={{ color: catInfo.color }}>
                      {getCategoryIcon(category as ExpenseCategory)}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">{catInfo.label}</p>
                    <p className="text-sm font-semibold text-slate-700">{formatCLP(amount)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filters and Search */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400"
            size={20}
          />
          <input
            type="text"
            placeholder="Buscar por nombre o proveedor..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter size={16} className="text-slate-400" />
          {/* Filtro de tipo solo en modo 'month' */}
          {viewMode === 'month' && (
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as ExpenseType | 'ALL')}
              className="px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm"
            >
              <option value="ALL">Todos los tipos</option>
              <option value="FIXED">Fijos</option>
              <option value="VARIABLE">Variables</option>
            </select>
          )}

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value as ExpenseCategory | 'ALL')}
            className="px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm"
          >
            <option value="ALL">Todas las categorías</option>
            {Object.entries(EXPENSE_CATEGORIES).map(([key, val]) => (
              <option key={key} value={key}>
                {val.label}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={() => handleOpenModal()}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition"
        >
          <Plus size={20} />
          Agregar Gasto
        </button>
      </div>

      {/* Expense List */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                Gasto
              </th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                Categoría
              </th>
              <th className="text-center py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                Tipo
              </th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                Proveedor
              </th>
              <th className="text-right py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                Monto
              </th>
              <th className="text-center py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredExpenses.map((expense) => {
              const catInfo = EXPENSE_CATEGORIES[expense.category];

              return (
                <tr key={expense.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center"
                        style={{ backgroundColor: `${catInfo.color}15` }}
                      >
                        <span style={{ color: catInfo.color }}>
                          {getCategoryIcon(expense.category)}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium text-slate-800">{expense.name}</p>
                        {expense.description && (
                          <p className="text-sm text-slate-500 truncate max-w-[200px]">
                            {expense.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className="inline-flex items-center px-2 py-1 rounded-lg text-xs font-medium"
                      style={{
                        backgroundColor: `${catInfo.color}15`,
                        color: catInfo.color,
                      }}
                    >
                      {catInfo.label}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    {expense.isRecurring ? (
                      <div className="flex flex-col items-center gap-1">
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs font-medium">
                          <Repeat size={12} />
                          Fijo
                        </span>
                        {(expense.startDate || expense.endDate) && (
                          <span className="text-[9px] text-slate-400">
                            {expense.startDate ? new Date(expense.startDate + 'T12:00:00').toLocaleDateString('es-CL', { month: 'short', year: '2-digit' }) : '...'}
                            {' - '}
                            {expense.endDate ? new Date(expense.endDate + 'T12:00:00').toLocaleDateString('es-CL', { month: 'short', year: '2-digit' }) : 'hoy'}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1">
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-medium">
                          <Calendar size={12} />
                          Variable
                        </span>
                        <span className="text-[9px] text-slate-400">
                          {new Date(expense.expenseDate + 'T12:00:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })}
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-600 text-sm">{expense.provider || '-'}</td>
                  <td className="py-3 px-4 text-right">
                    <p className="font-bold text-slate-800">{formatCLP(expense.amount)}</p>
                    {expense.currency === 'UF' && (
                      <p className="text-xs text-slate-500">
                        {expense.originalAmount.toFixed(2)} UF
                      </p>
                    )}
                    {expense.currency === 'USD' && (
                      <p className="text-xs text-emerald-600">
                        ${expense.originalAmount.toFixed(2)} USD
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => handleOpenModal(expense)}
                        className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition"
                        title="Editar"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(expense.id)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition"
                        title="Eliminar"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {filteredExpenses.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <Receipt size={48} className="mx-auto mb-4 opacity-50" />
            <p>No hay gastos registrados para este mes</p>
            <button
              onClick={() => handleOpenModal()}
              className="mt-4 text-indigo-600 hover:text-indigo-700 font-medium"
            >
              Agregar primer gasto
            </button>
          </div>
        )}
      </div>

      {/* Expense Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-lg w-full max-h-[90vh] flex flex-col">
            <div className="border-b border-slate-200 p-4 flex justify-between items-center shrink-0">
              <h2 className="text-xl font-bold text-slate-800">
                {editingExpense ? 'Editar Gasto' : 'Nuevo Gasto'}
              </h2>
              <button
                onClick={handleCloseModal}
                className="p-2 hover:bg-slate-100 rounded-lg transition"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Nombre del Gasto *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ej: Figma, AWS, Arriendo oficina"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Descripción
                </label>
                <textarea
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Detalles adicionales..."
                  rows={2}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Category & Type */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Categoría *
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) =>
                      setFormData({ ...formData, category: e.target.value as ExpenseCategory })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  >
                    {Object.entries(EXPENSE_CATEGORIES).map(([key, val]) => (
                      <option key={key} value={key}>
                        {val.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Tipo de Gasto *
                  </label>
                  <select
                    value={formData.expenseType}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        expenseType: e.target.value as ExpenseType,
                        isRecurring: e.target.value === 'FIXED',
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="FIXED">Fijo (mensual)</option>
                    <option value="VARIABLE">Variable (puntual)</option>
                  </select>
                  <p className="text-[10px] text-slate-400 mt-1">
                    {formData.expenseType === 'FIXED'
                      ? 'Se aplica todos los meses dentro del período definido'
                      : 'Se aplica solo en el mes de la fecha'}
                  </p>
                </div>
              </div>

              {/* Amount */}
              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Monto *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.originalAmount || ''}
                    onChange={(e) => handleAmountChange(Number(e.target.value))}
                    placeholder="0"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Moneda</label>
                  <select
                    value={formData.currency}
                    onChange={(e) => handleCurrencyChange(e.target.value as Currency)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="CLP">CLP</option>
                    <option value="UF">UF</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>

              {formData.currency !== 'CLP' && formData.originalAmount > 0 && (
                <p className="text-sm text-slate-500">
                  Equivalente: {formatCLP(convertToCLP(formData.originalAmount, formData.currency, ufValue, usdValue))}
                  {formData.currency === 'UF' && ` (UF = $${ufValue.toLocaleString('es-CL')})`}
                  {formData.currency === 'USD' && ` (USD = $${usdValue.toLocaleString('es-CL')})`}
                </p>
              )}

              {/* Date & Provider */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Fecha *</label>
                  <input
                    type="date"
                    value={formData.expenseDate}
                    onChange={(e) => setFormData({ ...formData, expenseDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Proveedor</label>
                  <input
                    type="text"
                    value={formData.provider || ''}
                    onChange={(e) => setFormData({ ...formData, provider: e.target.value })}
                    placeholder="Ej: Adobe, Entel"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Recurring Options */}
              {formData.expenseType === 'FIXED' && (
                <div className="bg-indigo-50 rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-indigo-700 flex items-center gap-2">
                      <Repeat size={16} />
                      Período de Vigencia
                    </p>
                  </div>
                  <p className="text-[11px] text-indigo-600 -mt-1">
                    Define desde cuándo hasta cuándo aplica este gasto mensual. Luego podrás ajustar cada mes individualmente.
                  </p>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Desde (mes inicio) *</label>
                      <input
                        type="month"
                        value={formData.startDate ? formData.startDate.substring(0, 7) : ''}
                        onChange={(e) => setFormData({ ...formData, startDate: e.target.value ? `${e.target.value}-01` : '' })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Hasta (mes fin)</label>
                      <input
                        type="month"
                        value={formData.endDate ? formData.endDate.substring(0, 7) : ''}
                        onChange={(e) => setFormData({ ...formData, endDate: e.target.value ? `${e.target.value}-28` : '' })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm"
                      />
                      <p className="text-[9px] text-slate-400 mt-0.5">Vacío = sigue activo</p>
                    </div>
                  </div>

                  {/* Botón para abrir calendario de ajustes */}
                  {formData.startDate && formData.originalAmount > 0 && (
                    <button
                      type="button"
                      onClick={handleOpenScheduleModal}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-white border-2 border-indigo-300 text-indigo-700 rounded-lg hover:bg-indigo-100 hover:border-indigo-400 transition font-medium"
                    >
                      <CalendarDays size={18} />
                      Configurar Monto por Mes
                      {Object.keys(formData.monthlySchedule || {}).length > 0 && (
                        <span className="ml-2 px-2 py-0.5 bg-indigo-600 text-white text-xs rounded-full">
                          {Object.keys(formData.monthlySchedule || {}).length} meses
                        </span>
                      )}
                    </button>
                  )}

                  {formData.startDate && (
                    <div className="bg-white rounded p-2 border border-indigo-100">
                      <p className="text-[10px] text-indigo-700">
                        Este gasto aparecerá desde{' '}
                        <strong>{new Date(formData.startDate + 'T12:00:00').toLocaleDateString('es-CL', { month: 'long', year: 'numeric' })}</strong>
                        {formData.endDate ? (
                          <> hasta <strong>{new Date(formData.endDate + 'T12:00:00').toLocaleDateString('es-CL', { month: 'long', year: 'numeric' })}</strong></>
                        ) : (
                          <> en adelante</>
                        )}
                        . Monto base: <strong>{formatCLP(formData.currency === 'UF' ? formData.originalAmount * ufValue : formData.originalAmount)}</strong>/mes
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Invoice Number */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  N° Factura (opcional)
                </label>
                <input
                  type="text"
                  value={formData.invoiceNumber || ''}
                  onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })}
                  placeholder="Ej: 12345"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition"
                >
                  {editingExpense ? 'Guardar Cambios' : 'Agregar Gasto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Monthly Schedule Modal - Calendario de Ajustes por Mes */}
      {isScheduleModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            {/* Header */}
            <div className="border-b border-slate-200 p-4 flex justify-between items-center shrink-0">
              <div>
                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <CalendarDays size={22} className="text-indigo-600" />
                  Configurar Montos por Mes
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  {formData.name || 'Gasto'} - Monto base: {formatCLP(formData.currency === 'UF' ? formData.originalAmount * ufValue : formData.originalAmount)}
                  {formData.currency === 'UF' && ` (${formData.originalAmount.toFixed(2)} UF)`}
                </p>
              </div>
              <button
                onClick={() => setIsScheduleModalOpen(false)}
                className="p-2 hover:bg-slate-100 rounded-lg transition"
              >
                <X size={20} />
              </button>
            </div>

            {/* Year Navigation */}
            <div className="flex items-center justify-center gap-4 py-3 bg-slate-50 border-b border-slate-200 shrink-0">
              <button
                onClick={() => setScheduleYear((y) => y - 1)}
                className="p-2 hover:bg-white rounded-lg text-slate-500 transition border border-transparent hover:border-slate-200"
              >
                <ChevronLeft size={20} />
              </button>
              <span className="text-xl font-bold text-slate-800 min-w-[80px] text-center">{scheduleYear}</span>
              <button
                onClick={() => setScheduleYear((y) => y + 1)}
                className="p-2 hover:bg-white rounded-lg text-slate-500 transition border border-transparent hover:border-slate-200"
              >
                <ChevronRight size={20} />
              </button>
            </div>

            {/* Month Grid */}
            <div className="p-4 overflow-y-auto flex-1">
              {/* Editor de Factura Modal (dentro del calendario) */}
              {invoiceEditMonth && (
                <div className="mb-4 p-4 bg-indigo-50 border-2 border-indigo-300 rounded-xl">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-bold text-indigo-800 flex items-center gap-2">
                      <FileText size={18} />
                      Registrar Factura - {MONTH_NAMES_FULL[parseInt(invoiceEditMonth.split('-')[1])]} {invoiceEditMonth.split('-')[0]}
                    </h4>
                    <button
                      onClick={handleCancelInvoiceEdit}
                      className="p-1 hover:bg-indigo-100 rounded-lg transition"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {/* Fecha de factura */}
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Fecha de Factura/Cargo
                      </label>
                      <input
                        type="date"
                        value={invoiceDate}
                        onChange={(e) => {
                          setInvoiceDate(e.target.value);
                          handleFetchExchangeRate(e.target.value);
                        }}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm"
                      />
                    </div>

                    {/* Número de factura */}
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        N° de Factura (opcional)
                      </label>
                      <input
                        type="text"
                        value={invoiceNumber}
                        onChange={(e) => setInvoiceNumber(e.target.value)}
                        placeholder="Ej: INV-2024-001"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm"
                      />
                    </div>

                    {/* Monto */}
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Monto ({formData.currency})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={invoiceAmount || ''}
                        onChange={(e) => setInvoiceAmount(Number(e.target.value))}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm"
                      />
                    </div>

                    {/* Tipo de cambio (solo si no es CLP) */}
                    {formData.currency !== 'CLP' && (
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Tipo de Cambio {formData.currency === 'USD' ? '(USD)' : '(UF)'}
                        </label>
                        <div className="flex items-center gap-2">
                          {loadingExchangeRate ? (
                            <div className="flex items-center gap-2 px-3 py-2 bg-slate-100 rounded-lg text-sm text-slate-500">
                              <Loader2 size={16} className="animate-spin" />
                              Buscando...
                            </div>
                          ) : (
                            <div className="flex-1 px-3 py-2 bg-slate-100 rounded-lg text-sm">
                              {fetchedExchangeRate
                                ? `$${fetchedExchangeRate.toLocaleString('es-CL', { maximumFractionDigits: 2 })}`
                                : `$${(formData.currency === 'USD' ? usdValue : ufValue).toLocaleString('es-CL')}`}
                              {invoiceDate && fetchedExchangeRate && (
                                <span className="text-xs text-emerald-600 ml-2">
                                  (al {new Date(invoiceDate + 'T12:00:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })})
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Preview de conversión */}
                  {formData.currency !== 'CLP' && invoiceAmount > 0 && (
                    <div className="mt-3 p-3 bg-white rounded-lg border border-indigo-200">
                      <p className="text-sm text-slate-600">
                        <strong>{invoiceAmount.toFixed(2)} {formData.currency}</strong> × ${(fetchedExchangeRate || (formData.currency === 'USD' ? usdValue : ufValue)).toLocaleString('es-CL')} = {' '}
                        <strong className="text-indigo-700">
                          {formatCLP(invoiceAmount * (fetchedExchangeRate || (formData.currency === 'USD' ? usdValue : ufValue)))}
                        </strong>
                      </p>
                    </div>
                  )}

                  {/* Botones */}
                  <div className="flex justify-end gap-2 mt-4">
                    <button
                      onClick={handleCancelInvoiceEdit}
                      className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition text-sm"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={handleSaveInvoice}
                      className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition text-sm"
                    >
                      Guardar Factura
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-4 gap-3">
                {Array.from({ length: 12 }, (_, i) => {
                  const monthKey = `${scheduleYear}-${i}`;
                  const monthData = monthlySchedule[monthKey];
                  const isInPeriod = getScheduleMonths.some((m) => m.key === monthKey);
                  const isActive = monthData?.isActive ?? true;
                  const amount = monthData?.amount ?? formData.originalAmount;
                  // Usar tipo de cambio histórico si está disponible, sino usar el actual
                  const rateToUse = monthData?.exchangeRate || (formData.currency === 'USD' ? usdValue : ufValue);
                  const amountCLP = formData.currency === 'CLP' ? amount : amount * rateToUse;
                  const isDifferentFromBase = amount !== formData.originalAmount;
                  const hasInvoice = !!monthData?.invoiceDate;
                  const isEditingInvoice = invoiceEditMonth === monthKey;

                  if (!isInPeriod) {
                    // Mes fuera del período
                    return (
                      <div
                        key={monthKey}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-100 opacity-50"
                      >
                        <div className="text-center">
                          <p className="text-xs font-medium text-slate-400">{MONTH_NAMES[i]}</p>
                          <p className="text-[10px] text-slate-300 mt-1">Fuera del período</p>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={monthKey}
                      className={`p-3 rounded-xl border-2 transition-all ${
                        isEditingInvoice
                          ? 'bg-indigo-100 border-indigo-400 ring-2 ring-indigo-300'
                          : !isActive
                          ? 'bg-red-50 border-red-200'
                          : hasInvoice
                          ? 'bg-blue-50 border-blue-300'
                          : isDifferentFromBase
                          ? 'bg-amber-50 border-amber-300'
                          : 'bg-emerald-50 border-emerald-200'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-bold text-slate-700">{MONTH_NAMES[i]}</p>
                        <button
                          onClick={() => handleToggleMonthActive(monthKey)}
                          className={`p-1 rounded-full transition ${
                            isActive
                              ? 'bg-emerald-100 text-emerald-600 hover:bg-emerald-200'
                              : 'bg-red-100 text-red-600 hover:bg-red-200'
                          }`}
                          title={isActive ? 'Desactivar este mes' : 'Activar este mes'}
                        >
                          {isActive ? <Check size={14} /> : <XCircle size={14} />}
                        </button>
                      </div>

                      {isActive && (
                        <>
                          <div className="space-y-1">
                            <p className="text-lg font-bold text-slate-800">
                              {formatCLP(amountCLP)}
                            </p>
                            {formData.currency === 'UF' && (
                              <p className="text-[10px] text-slate-500">{amount.toFixed(2)} UF</p>
                            )}
                            {formData.currency === 'USD' && (
                              <p className="text-[10px] text-emerald-600">${amount.toFixed(2)} USD</p>
                            )}

                            {/* Mostrar info de factura si existe */}
                            {hasInvoice && (
                              <div className="mt-2 pt-2 border-t border-blue-200">
                                <div className="flex items-center gap-1 text-[9px] text-blue-600">
                                  <FileText size={10} />
                                  <span>
                                    {new Date(monthData.invoiceDate! + 'T12:00:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })}
                                  </span>
                                </div>
                                {monthData.exchangeRate && formData.currency !== 'CLP' && (
                                  <p className="text-[9px] text-blue-500">
                                    TC: ${monthData.exchangeRate.toLocaleString('es-CL', { maximumFractionDigits: 2 })}
                                  </p>
                                )}
                                {monthData.invoiceNumber && (
                                  <p className="text-[9px] text-slate-400 truncate">
                                    #{monthData.invoiceNumber}
                                  </p>
                                )}
                              </div>
                            )}

                            {/* Botón para registrar/editar factura */}
                            <button
                              onClick={() => handleOpenInvoiceEdit(monthKey)}
                              className={`w-full mt-2 px-2 py-1.5 text-[10px] rounded-lg transition flex items-center justify-center gap-1 ${
                                hasInvoice
                                  ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              <FileText size={12} />
                              {hasInvoice ? 'Editar Factura' : 'Registrar Factura'}
                            </button>
                          </div>
                        </>
                      )}

                      {!isActive && (
                        <div className="text-center py-2">
                          <p className="text-xs text-red-500 font-medium">No aplica</p>
                          <p className="text-[9px] text-red-400">Sin cobro este mes</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Leyenda */}
              <div className="flex items-center justify-center gap-4 mt-4 pt-4 border-t border-slate-200 flex-wrap">
                <div className="flex items-center gap-2 text-xs">
                  <div className="w-4 h-4 rounded bg-emerald-200 border border-emerald-300" />
                  <span className="text-slate-600">Monto base</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <div className="w-4 h-4 rounded bg-amber-200 border border-amber-300" />
                  <span className="text-slate-600">Monto personalizado</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <div className="w-4 h-4 rounded bg-blue-200 border border-blue-300" />
                  <span className="text-slate-600">Con factura</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <div className="w-4 h-4 rounded bg-red-200 border border-red-300" />
                  <span className="text-slate-600">No aplica</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="border-t border-slate-200 p-4 flex justify-between items-center shrink-0 bg-slate-50">
              <button
                type="button"
                onClick={handleApplyBaseToAll}
                className="px-4 py-2 text-indigo-600 border border-indigo-300 rounded-lg hover:bg-indigo-50 transition text-sm"
              >
                Aplicar monto base a todos
              </button>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsScheduleModalOpen(false)}
                  className="px-4 py-2 text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveSchedule}
                  className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition"
                >
                  Guardar Configuración
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
