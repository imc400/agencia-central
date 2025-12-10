
import React, { useState, useMemo } from 'react';
import { Client, Project, ProjectStatus, ServiceType, Currency, MonthlyAdjustment, ProjectPayment } from '../types';
import { Plus, Search, Edit2, Trash2, Mail, Briefcase, PenLine, CalendarRange, X, Calculator, Power, ChevronLeft, ChevronRight, Calendar, Repeat, TrendingUp, Wallet, Filter, CheckCircle2 } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface ClientListProps {
  clients: Client[];
  projects: Project[];
  ufValue: number;
  onAddClient: (client: Client) => void;
  onUpdateClient: (client: Client) => void;
  onDeleteClient: (id: string) => void;
  onAddProject: (project: Project) => void; 
  onUpdateProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => void;
}

type FilterType = 'ALL' | 'RECURRING' | 'PROJECTS';

export const ClientList: React.FC<ClientListProps> = ({ clients, projects, ufValue, onAddClient, onUpdateClient, onDeleteClient, onAddProject, onUpdateProject, onDeleteProject }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<FilterType>('ALL');
  
  // Month Navigation State
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const viewDate = new Date(selectedYear, selectedMonth, 1);
  const [showForecastChart, setShowForecastChart] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // Quick Project Add
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  
  // Edit Existing Project Modal
  const [isEditProjectModalOpen, setIsEditProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  // Billing Schedule Modal
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [schedulingClient, setSchedulingClient] = useState<Client | null>(null);

  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [selectedClientForProject, setSelectedClientForProject] = useState<Client | null>(null);

  // Client Form State
  const [clientType, setClientType] = useState<'monthly' | 'one-off'>('monthly');
  const [formData, setFormData] = useState<Partial<Client>>({
    name: '', company: '', email: '', phone: '', monthlyFee: 0, originalAmount: 0, currency: 'CLP', isActive: true, billingSchedule: {}, onboardingDate: new Date().toISOString().split('T')[0]
  });
  
  // One-off Project State (inside Client Modal)
  const [oneOffProjectData, setOneOffProjectData] = useState({
      originalAmount: 0,
      currency: 'CLP' as Currency,
      dueDate: new Date().toISOString().split('T')[0],
      name: 'Sitio Web / Proyecto Único',
      payments: [] as ProjectPayment[]
  });

  // Quick Project Form State
  const [quickProjectData, setQuickProjectData] = useState({
      name: '',
      originalAmount: 0,
      currency: 'CLP' as Currency,
      dueDate: new Date().toISOString().split('T')[0],
      serviceType: ServiceType.WEB_DEV,
      payments: [] as ProjectPayment[]
  });

  // Edit Project Form State
  const [editProjectData, setEditProjectData] = useState<{
      status: ProjectStatus;
      dueDate: string;
      originalAmount: number;
      currency: Currency;
      payments: ProjectPayment[];
  }>({
      status: ProjectStatus.PLANNING,
      dueDate: '',
      originalAmount: 0,
      currency: 'CLP',
      payments: []
  });

  // Navigation Handlers
  const handleMonthSelect = (year: number, month: number) => {
    setSelectedYear(year);
    setSelectedMonth(month);
    // Reset filter to ALL when changing month to avoid confusion
    setFilterType('ALL');
  };
  const handleYearChange = (year: number) => setSelectedYear(year);

  const viewMonthKey = `${viewDate.getFullYear()}-${viewDate.getMonth()}`;
  const viewMonthLabel = viewDate.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });

  const MONTH_NAMES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();

  // Calculate revenue data for all months of the year
  const yearlyMonthData = useMemo(() => {
    return Array.from({ length: 12 }, (_, monthIndex) => {
      const year = selectedYear;
      const month = monthIndex;
      const d = new Date(year, month, 1);

      // Calculate recurring revenue for this month
      const recurringRev = clients
        .filter(c => {
          if (c.originalAmount === 0) return false;
          const key = `${year}-${month}`;
          const adj = c.billingSchedule?.[key];
          if (adj?.status === 'NOT_APPLICABLE') return false;
          if (adj) return true;
          const onboarding = new Date(c.onboardingDate);
          const onboardingMonth = new Date(onboarding.getFullYear(), onboarding.getMonth(), 1);
          if (d < onboardingMonth) return false;
          if (!c.isActive) {
            const scheduledMonths = Object.keys(c.billingSchedule || {})
              .filter(k => c.billingSchedule[k]?.status !== 'NOT_APPLICABLE')
              .map(k => { const [y, m] = k.split('-').map(Number); return new Date(y, m, 1); })
              .sort((a, b) => b.getTime() - a.getTime());
            if (scheduledMonths.length > 0 && d > scheduledMonths[0]) return false;
          }
          return true;
        })
        .reduce((acc, client) => {
          const key = `${year}-${month}`;
          const adj = client.billingSchedule?.[key];
          let fee = client.currency === 'UF' ? client.originalAmount * ufValue : client.monthlyFee;
          if (adj?.status === 'CUSTOM' && adj.customAmount !== undefined) {
            fee = client.currency === 'UF' ? adj.customAmount * ufValue : adj.customAmount;
          } else if (adj?.status === 'PARTIAL' && adj.daysActive) {
            fee = (fee / 30) * adj.daysActive;
          }
          return acc + fee;
        }, 0);

      // Calculate project revenue for this month - SOLO usa payments configurados
      // Si un proyecto no tiene payments, NO aparece en ningún mes
      const projectRev = projects.reduce((acc, project) => {
        if (!project.payments || project.payments.length === 0) return acc;

        const monthPayments = project.payments.filter(p => {
          if (!p.dueDate) return false;
          const pd = new Date(p.dueDate);
          return pd.getFullYear() === year && pd.getMonth() === month;
        });

        if (monthPayments.length > 0) {
          return acc + monthPayments.reduce((s, p) => s + (project.currency === 'UF' ? p.originalAmount * ufValue : p.amount), 0);
        }
        return acc;
      }, 0);

      const totalRev = recurringRev + projectRev;

      return { month, year, label: MONTH_NAMES[monthIndex], revenue: totalRev };
    });
  }, [clients, projects, selectedYear, ufValue]);

  const fmtMoney = (amount: number) => {
      return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(amount);
  };

  // --- Calculation Helpers ---
  
  const getClientMonthData = (client: Client, date: Date = viewDate) => {
      const year = date.getFullYear();
      const month = date.getMonth();
      const key = `${year}-${month}`;

      const isRecurring = client.originalAmount > 0;
      const adjustment = client.billingSchedule?.[key];
      const onboarding = new Date(client.onboardingDate);

      // Verificar si es el mes de onboarding
      const isOnboardingMonth = onboarding.getFullYear() === year && onboarding.getMonth() === month;
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      let effectiveStatus = 'ACTIVO';
      let prorrateDays = daysInMonth; // Por defecto mes completo

      if (adjustment) {
          if (adjustment.status === 'NOT_APPLICABLE') effectiveStatus = 'NO APLICA';
          else if (adjustment.status === 'PARTIAL') {
              effectiveStatus = 'PARCIAL';
              prorrateDays = adjustment.daysActive || 15;
          } else if (adjustment.status === 'CUSTOM') {
              effectiveStatus = 'CUSTOM';
          }
      } else if (isOnboardingMonth && onboarding.getDate() > 1) {
          // Prorrateo automático por fecha de inicio
          effectiveStatus = 'INICIO';
          prorrateDays = daysInMonth - onboarding.getDate() + 1;
      } else {
          // Verificar si el mes es anterior al onboarding
          const monthStart = new Date(year, month, 1);
          if (monthStart < new Date(onboarding.getFullYear(), onboarding.getMonth(), 1)) {
              effectiveStatus = 'INACTIVO'; // Antes de ser cliente
          } else if (!client.isActive && date >= new Date()) {
              // Solo aplicar inactivo global para presente/futuro
              effectiveStatus = 'INACTIVO';
          }
      }

      const baseFeeCLP = client.currency === 'UF' ? client.originalAmount * ufValue : client.monthlyFee;
      let effectiveAmount = baseFeeCLP;

      if (effectiveStatus === 'NO APLICA' || effectiveStatus === 'INACTIVO') {
          effectiveAmount = 0;
      } else if (effectiveStatus === 'CUSTOM' && adjustment?.customAmount !== undefined) {
          // Monto personalizado (real cobrado)
          effectiveAmount = client.currency === 'UF' ? adjustment.customAmount * ufValue : adjustment.customAmount;
      } else if (effectiveStatus === 'PARCIAL' || effectiveStatus === 'INICIO') {
          effectiveAmount = (baseFeeCLP / daysInMonth) * prorrateDays;
      }

      return { isRecurring, effectiveStatus, effectiveAmount, prorrateDays, daysInMonth, customAmount: adjustment?.customAmount };
  };

  // SOLO usa payments configurados - sin fallback de dueDate
  // Si un proyecto no tiene payments[], NO aparece en ningún mes
  const getProjectMonthAmount = (project: Project, date: Date = viewDate) => {
      if (!project.payments || project.payments.length === 0) return 0;

      let totalForMonth = 0;
      for (const payment of project.payments) {
          if (!payment.dueDate) continue;
          const payDate = new Date(payment.dueDate);
          if (payDate.getMonth() === date.getMonth() && payDate.getFullYear() === date.getFullYear()) {
              const paymentAmount = project.currency === 'UF'
                  ? payment.originalAmount * ufValue
                  : payment.amount;
              totalForMonth += paymentAmount;
          }
      }
      return totalForMonth;
  };

  // --- Helper: Check if client is active in the selected month ---
  const isClientActiveInMonth = (client: Client, date: Date = viewDate): boolean => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const key = `${year}-${month}`;

    // Si el cliente tiene originalAmount = 0, es solo de proyectos (sin fee recurrente)
    const isRecurring = client.originalAmount > 0;

    // Si no es recurrente, no aplicar filtro de billingSchedule (depende de proyectos)
    if (!isRecurring) return true;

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
    // Si no hay billingSchedule para este mes y está inactivo, solo mostrar en meses futuros si tiene datos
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

  // --- Statistics Calculation for Header ---
  // Solo contar clientes que están activos este mes según billingSchedule
  const totalRecurringRevenue = clients
    .filter(client => isClientActiveInMonth(client, viewDate))
    .reduce((acc, client) => acc + getClientMonthData(client, viewDate).effectiveAmount, 0);
  const totalProjectsRevenue = projects.reduce((acc, project) => acc + getProjectMonthAmount(project, viewDate), 0);
  const totalMonthRevenue = totalRecurringRevenue + totalProjectsRevenue;

  // --- Chart Data Calculation (Historical + Forecast) ---
  // Range: -12 months to +6 months
  const chartData = Array.from({ length: 19 }, (_, i) => {
      const offset = i - 12; // Start from 12 months ago
      const d = new Date(viewDate.getFullYear(), viewDate.getMonth() + offset, 1);
      const mName = d.toLocaleDateString('es-ES', { month: 'short', year: '2-digit' });

      // Solo incluir clientes activos en ese mes según billingSchedule
      const rec = clients
        .filter(c => isClientActiveInMonth(c, d))
        .reduce((acc, c) => acc + getClientMonthData(c, d).effectiveAmount, 0);
      const proj = projects.reduce((acc, p) => acc + getProjectMonthAmount(p, d), 0);

      const isPast = offset < 0;
      const isCurrent = offset === 0;

      return {
        name: mName,
        Recurrente: rec,
        Proyectos: proj,
        Total: rec + proj,
        isForecast: !isPast && !isCurrent
      };
  });

  // --- Helper: Check if client has project payments this month ---
  // SOLO cuenta pagos con monto > 0 en este mes
  const hasProjectPaymentsThisMonth = (clientId: string) => {
    return projects.some(p => {
      if (p.clientId !== clientId) return false;
      if (!p.payments || p.payments.length === 0) return false;

      return p.payments.some(payment => {
        if (!payment.dueDate) return false;
        if (payment.amount <= 0 && payment.originalAmount <= 0) return false; // Ignorar pagos de $0
        const payDate = new Date(payment.dueDate);
        return payDate.getMonth() === viewDate.getMonth() && payDate.getFullYear() === viewDate.getFullYear();
      });
    });
  };

  // --- Filter Logic ---

  const filteredClients = clients.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          c.company.toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;

    const hasPaymentsThisMonth = hasProjectPaymentsThisMonth(c.id);
    const { effectiveAmount } = getClientMonthData(c);
    const hasRecurringRevenueThisMonth = effectiveAmount > 0;

    // Filter Logic por tipo
    if (filterType === 'RECURRING') {
      // Solo mostrar si tiene facturación recurrente este mes
      return hasRecurringRevenueThisMonth;
    }
    if (filterType === 'PROJECTS') {
      // Solo mostrar si tiene pagos de proyecto este mes
      return hasPaymentsThisMonth;
    }

    // ALL: Cliente debe tener ALGÚN ingreso este mes (recurrente O proyecto)
    // Si no tiene ninguno de los dos, no aparece en la lista
    return hasRecurringRevenueThisMonth || hasPaymentsThisMonth;
  });

  // --- Modals Handlers ---

  const handleOpenModal = (client?: Client) => {
    if (client) {
      setEditingClient(client);
      setFormData(client);
      setClientType(client.monthlyFee > 0 || (client.originalAmount > 0) ? 'monthly' : 'one-off');
    } else {
      setEditingClient(null);
      setClientType('monthly');
      setFormData({
        name: '', company: '', email: '', phone: '', monthlyFee: 0, originalAmount: 0, currency: 'CLP', isActive: true, onboardingDate: new Date().toISOString().split('T')[0], billingSchedule: {}
      });
      setOneOffProjectData({ originalAmount: 0, currency: 'CLP', dueDate: new Date().toISOString().split('T')[0], name: 'Nuevo Proyecto', payments: [] });
    }
    setIsModalOpen(true);
  };

  const handleOpenProjectModal = (client: Client) => {
      setSelectedClientForProject(client);
      setQuickProjectData({ name: '', originalAmount: 0, currency: 'CLP', dueDate: new Date().toISOString().split('T')[0], serviceType: ServiceType.WEB_DEV, payments: [] });
      setIsProjectModalOpen(true);
  }

  const handleOpenEditProjectModal = (project: Project) => {
      setEditingProject(project);
      setEditProjectData({
          status: project.status,
          dueDate: project.dueDate,
          originalAmount: project.originalAmount,
          currency: project.currency,
          payments: project.payments || []
      });
      setIsEditProjectModalOpen(true);
  }

  const handleOpenScheduleModal = (client: Client) => {
      setSchedulingClient(client);
      setIsScheduleModalOpen(true);
  }

  const handleUpdateSchedule = (client: Client, yearMonth: string, adjustment: MonthlyAdjustment) => {
      const updatedSchedule = { ...client.billingSchedule, [yearMonth]: adjustment };
      const newClient = { ...client, billingSchedule: updatedSchedule };
      onUpdateClient(newClient);
      setSchedulingClient(newClient);
  };

  const toggleClientActive = (client: Client) => {
      onUpdateClient({ ...client, isActive: !client.isActive });
  };

  const handleSubmitClient = (e: React.FormEvent) => {
    e.preventDefault();
    const rawAmount = clientType === 'monthly' ? Number(formData.originalAmount) : 0;
    const finalMonthlyFee = formData.currency === 'UF' ? rawAmount * ufValue : rawAmount;
    
    let clientId = editingClient ? editingClient.id : Math.random().toString(36).substr(2, 9);
    const clientData: Client = {
        ...(formData as Client),
        id: clientId,
        originalAmount: rawAmount,
        monthlyFee: finalMonthlyFee
    };

    if (editingClient) onUpdateClient(clientData);
    else {
      onAddClient(clientData);
      if (clientType === 'one-off' && oneOffProjectData.originalAmount > 0) {
          const projectBudget = oneOffProjectData.currency === 'UF' ? oneOffProjectData.originalAmount * ufValue : oneOffProjectData.originalAmount;

          // Usar los pagos configurados o crear un pago único al 100% si no hay cuotas
          let finalPayments = oneOffProjectData.payments;
          if (finalPayments.length === 0) {
              // Sin cuotas configuradas: crear pago único al 100%
              finalPayments = [{
                  percentage: 100,
                  amount: projectBudget,
                  originalAmount: oneOffProjectData.originalAmount,
                  dueDate: oneOffProjectData.dueDate,
                  status: 'PENDING' as const
              }];
          } else {
              // Recalcular amounts con los valores actuales
              finalPayments = finalPayments.map(p => ({
                  ...p,
                  amount: (oneOffProjectData.originalAmount * p.percentage / 100) * (oneOffProjectData.currency === 'UF' ? ufValue : 1),
                  originalAmount: oneOffProjectData.originalAmount * p.percentage / 100
              }));
          }

          onAddProject({
              id: Math.random().toString(36).substr(2, 9),
              clientId: clientId,
              name: oneOffProjectData.name,
              serviceType: ServiceType.WEB_DEV,
              ownerId: '',
              status: ProjectStatus.PLANNING,
              startDate: new Date().toISOString().split('T')[0],
              dueDate: oneOffProjectData.dueDate,
              description: 'Proyecto creado automáticamente.',
              budget: Number(projectBudget),
              originalAmount: Number(oneOffProjectData.originalAmount),
              currency: oneOffProjectData.currency,
              files: [],
              payments: finalPayments
          });
      }
    }
    setIsModalOpen(false);
  };

  const handleSubmitQuickProject = (e: React.FormEvent) => {
      e.preventDefault();
      if (!selectedClientForProject) return;
      const budget = quickProjectData.currency === 'UF' ? quickProjectData.originalAmount * ufValue : quickProjectData.originalAmount;

      // Si no hay cuotas configuradas, crear automáticamente un pago al 100% con la fecha indicada
      let finalPayments = quickProjectData.payments;
      if (finalPayments.length === 0 && quickProjectData.originalAmount > 0) {
          finalPayments = [{
              percentage: 100,
              amount: budget,
              originalAmount: quickProjectData.originalAmount,
              dueDate: quickProjectData.dueDate,
              status: 'PENDING' as const
          }];
      }

      onAddProject({
          id: Math.random().toString(36).substr(2, 9),
          clientId: selectedClientForProject.id,
          name: quickProjectData.name,
          serviceType: quickProjectData.serviceType,
          ownerId: '',
          status: ProjectStatus.PLANNING,
          startDate: new Date().toISOString().split('T')[0],
          dueDate: quickProjectData.dueDate,
          description: 'Proyecto extra.',
          budget: Number(budget),
          originalAmount: Number(quickProjectData.originalAmount),
          currency: quickProjectData.currency,
          files: [],
          payments: finalPayments
      });
      setIsProjectModalOpen(false);
  };

  const handleSubmitEditProject = (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingProject) return;
      const budget = editProjectData.currency === 'UF' ? editProjectData.originalAmount * ufValue : editProjectData.originalAmount;

      // Si no hay cuotas configuradas, crear automáticamente un pago al 100%
      let finalPayments = editProjectData.payments;
      if (finalPayments.length === 0 && editProjectData.originalAmount > 0) {
          finalPayments = [{
              percentage: 100,
              amount: budget,
              originalAmount: editProjectData.originalAmount,
              dueDate: editProjectData.dueDate,
              status: 'PENDING' as const
          }];
      }

      onUpdateProject({
          ...editingProject,
          status: editProjectData.status,
          dueDate: editProjectData.dueDate,
          originalAmount: editProjectData.originalAmount,
          currency: editProjectData.currency,
          budget: Number(budget),
          payments: finalPayments
      });
      setIsEditProjectModalOpen(false);
  };

  // Helper para agregar un pago
  const addPayment = () => {
      const totalPercent = editProjectData.payments.reduce((sum, p) => sum + p.percentage, 0);
      const remainingPercent = 100 - totalPercent;
      if (remainingPercent <= 0) return;

      const newPayment: ProjectPayment = {
          percentage: remainingPercent,
          amount: (editProjectData.originalAmount * remainingPercent / 100) * (editProjectData.currency === 'UF' ? ufValue : 1),
          originalAmount: editProjectData.originalAmount * remainingPercent / 100,
          dueDate: editProjectData.dueDate || new Date().toISOString().split('T')[0],
          status: 'PENDING'
      };
      setEditProjectData({
          ...editProjectData,
          payments: [...editProjectData.payments, newPayment]
      });
  };

  // Helper para actualizar un pago
  const updatePayment = (index: number, field: keyof ProjectPayment, value: any) => {
      const updated = [...editProjectData.payments];
      updated[index] = { ...updated[index], [field]: value };

      // Recalcular amounts si cambia el porcentaje
      if (field === 'percentage') {
          updated[index].originalAmount = editProjectData.originalAmount * Number(value) / 100;
          updated[index].amount = updated[index].originalAmount * (editProjectData.currency === 'UF' ? ufValue : 1);
      }

      setEditProjectData({ ...editProjectData, payments: updated });
  };

  // Helper para eliminar un pago
  const removePayment = (index: number) => {
      const updated = editProjectData.payments.filter((_, i) => i !== index);
      setEditProjectData({ ...editProjectData, payments: updated });
  };

  // Helpers para Quick Project payments
  const addQuickPayment = () => {
      const totalPercent = quickProjectData.payments.reduce((sum, p) => sum + p.percentage, 0);
      const remainingPercent = 100 - totalPercent;
      if (remainingPercent <= 0) return;

      const newPayment: ProjectPayment = {
          percentage: remainingPercent,
          amount: (quickProjectData.originalAmount * remainingPercent / 100) * (quickProjectData.currency === 'UF' ? ufValue : 1),
          originalAmount: quickProjectData.originalAmount * remainingPercent / 100,
          dueDate: quickProjectData.dueDate || new Date().toISOString().split('T')[0],
          status: 'PENDING'
      };
      setQuickProjectData({
          ...quickProjectData,
          payments: [...quickProjectData.payments, newPayment]
      });
  };

  const updateQuickPayment = (index: number, field: keyof ProjectPayment, value: any) => {
      const updated = [...quickProjectData.payments];
      updated[index] = { ...updated[index], [field]: value };
      if (field === 'percentage') {
          updated[index].originalAmount = quickProjectData.originalAmount * Number(value) / 100;
          updated[index].amount = updated[index].originalAmount * (quickProjectData.currency === 'UF' ? ufValue : 1);
      }
      setQuickProjectData({ ...quickProjectData, payments: updated });
  };

  const removeQuickPayment = (index: number) => {
      const updated = quickProjectData.payments.filter((_, i) => i !== index);
      setQuickProjectData({ ...quickProjectData, payments: updated });
  };

  // Helpers para OneOff Project payments (en modal de creación de cliente)
  const addOneOffPayment = () => {
      const totalPercent = oneOffProjectData.payments.reduce((sum, p) => sum + p.percentage, 0);
      const remainingPercent = 100 - totalPercent;
      if (remainingPercent <= 0) return;

      const newPayment: ProjectPayment = {
          percentage: remainingPercent,
          amount: (oneOffProjectData.originalAmount * remainingPercent / 100) * (oneOffProjectData.currency === 'UF' ? ufValue : 1),
          originalAmount: oneOffProjectData.originalAmount * remainingPercent / 100,
          dueDate: oneOffProjectData.dueDate || new Date().toISOString().split('T')[0],
          status: 'PENDING'
      };
      setOneOffProjectData({
          ...oneOffProjectData,
          payments: [...oneOffProjectData.payments, newPayment]
      });
  };

  const updateOneOffPayment = (index: number, field: keyof ProjectPayment, value: any) => {
      const updated = [...oneOffProjectData.payments];
      updated[index] = { ...updated[index], [field]: value };
      if (field === 'percentage') {
          updated[index].originalAmount = oneOffProjectData.originalAmount * Number(value) / 100;
          updated[index].amount = updated[index].originalAmount * (oneOffProjectData.currency === 'UF' ? ufValue : 1);
      }
      setOneOffProjectData({ ...oneOffProjectData, payments: updated });
  };

  const removeOneOffPayment = (index: number) => {
      const updated = oneOffProjectData.payments.filter((_, i) => i !== index);
      setOneOffProjectData({ ...oneOffProjectData, payments: updated });
  };

  // Genera todos los meses del año actual para poder ver historial completo
  const getYearMonths = () => {
      const result = [];
      const today = new Date();
      const currentYear = today.getFullYear();
      const currentMonth = today.getMonth();

      // Mostrar desde enero del año actual hasta 3 meses adelante
      for (let month = 0; month <= Math.min(currentMonth + 3, 14); month++) {
          const year = currentYear + Math.floor(month / 12);
          const m = month % 12;
          const d = new Date(year, m, 1);
          result.push({
              key: `${d.getFullYear()}-${d.getMonth()}`,
              label: d.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }),
              dateObj: d,
              isPast: d < new Date(today.getFullYear(), today.getMonth(), 1),
              isCurrent: d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth()
          });
      }
      return result;
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
            <h2 className="text-2xl font-bold text-slate-800">Gestión & Finanzas</h2>
            <p className="text-sm text-slate-500">Administra clientes, proyectos y visualiza el flujo de caja.</p>
        </div>
        

        <div className="flex gap-2">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={18} />
                <input
                    type="text"
                    placeholder="Buscar cliente..."
                    className="pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none w-full sm:w-64"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>
            <button
                onClick={() => {
                    // Abrir modal de proyecto con selector de cliente
                    setSelectedClientForProject(null);
                    setQuickProjectData({
                        name: '',
                        originalAmount: 0,
                        currency: 'CLP',
                        dueDate: new Date(selectedYear, selectedMonth, 15).toISOString().split('T')[0], // Default al mes seleccionado
                        serviceType: ServiceType.WEB_DEV,
                        payments: []
                    });
                    setIsProjectModalOpen(true);
                }}
                className="bg-amber-500 hover:bg-amber-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition"
            >
                <Briefcase size={18} /> Nuevo Proyecto
            </button>
            <button
                onClick={() => handleOpenModal()}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition"
            >
                <Plus size={18} /> Nuevo Cliente
            </button>
        </div>
      </div>

      {/* Year/Month Selector - Revenue Based */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => handleYearChange(selectedYear - 1)} className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 transition">
            <ChevronLeft size={20} />
          </button>
          <h3 className="text-lg font-bold text-slate-800">{selectedYear}</h3>
          <button onClick={() => handleYearChange(selectedYear + 1)} className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 transition">
            <ChevronRight size={20} />
          </button>
        </div>
        <div className="grid grid-cols-12 gap-1">
          {yearlyMonthData.map((md) => {
            const isFuture = md.year > currentYear || (md.year === currentYear && md.month > currentMonth);
            const isSelected = selectedMonth === md.month;
            const maxRev = Math.max(...yearlyMonthData.map(m => m.revenue), 1);
            const intensity = md.revenue / maxRev;

            let colorClass = 'bg-slate-100 text-slate-400 border-slate-200';
            if (!isFuture) {
              if (intensity >= 0.8) colorClass = 'bg-emerald-500 text-white border-emerald-600';
              else if (intensity >= 0.6) colorClass = 'bg-emerald-400 text-white border-emerald-500';
              else if (intensity >= 0.4) colorClass = 'bg-amber-400 text-white border-amber-500';
              else if (intensity >= 0.2) colorClass = 'bg-amber-500 text-white border-amber-600';
              else if (md.revenue > 0) colorClass = 'bg-slate-300 text-slate-700 border-slate-400';
              else colorClass = 'bg-slate-200 text-slate-500 border-slate-300';
            }

            return (
              <button
                key={md.month}
                onClick={() => handleMonthSelect(selectedYear, md.month)}
                className={`relative p-2 rounded-lg border-2 transition-all text-center ${colorClass} ${isSelected ? 'ring-2 ring-indigo-500 ring-offset-2 scale-105' : ''} ${!isFuture ? 'hover:scale-105 hover:shadow-md cursor-pointer' : 'cursor-default'}`}
                title={`${md.label} ${selectedYear}: ${isFuture ? 'Futuro' : fmtMoney(md.revenue)}`}
              >
                <span className="text-xs font-bold block">{md.label}</span>
                {!isFuture && md.revenue > 0 && (
                  <span className="text-[9px] opacity-90 block mt-0.5">
                    {md.revenue >= 1000000 ? `${(md.revenue / 1000000).toFixed(1)}M` : `${(md.revenue / 1000).toFixed(0)}K`}
                  </span>
                )}
                {selectedYear === currentYear && md.month === currentMonth && (
                  <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-indigo-600 rounded-full border-2 border-white" />
                )}
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-center gap-4 mt-3 text-xs">
          <span className="text-slate-500 font-medium">Seleccionado: <span className="capitalize">{viewMonthLabel}</span></span>
        </div>
      </div>

      {/* Financial Summary Cards with Filtering */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div 
             onClick={() => setFilterType('ALL')}
             className={`cursor-pointer bg-gradient-to-r from-indigo-600 to-indigo-800 rounded-xl p-5 text-white shadow-lg relative overflow-hidden transition-transform transform hover:scale-[1.02] ${filterType === 'ALL' ? 'ring-4 ring-indigo-200' : ''}`}
        >
             <div className="relative z-10">
                 <p className="text-indigo-200 text-xs font-bold uppercase tracking-wider mb-1">Facturación Total</p>
                 <h3 className="text-3xl font-bold">{fmtMoney(totalMonthRevenue)}</h3>
                 <p className="text-xs text-indigo-300 mt-1 flex items-center gap-1">
                     <CheckCircle2 size={12}/> {filteredClients.length} items listados
                 </p>
             </div>
             <Wallet className="absolute right-4 bottom-4 text-indigo-500/30 w-16 h-16" />
        </div>
        
        <div 
            onClick={() => setFilterType(filterType === 'RECURRING' ? 'ALL' : 'RECURRING')}
            className={`cursor-pointer bg-white rounded-xl p-5 border shadow-sm flex items-center justify-between transition-all hover:bg-slate-50 ${filterType === 'RECURRING' ? 'border-emerald-500 ring-2 ring-emerald-100 bg-emerald-50/20' : 'border-slate-200'}`}
        >
            <div>
                <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Recurrente (Fee)</p>
                <h3 className="text-2xl font-bold text-slate-700">{fmtMoney(totalRecurringRevenue)}</h3>
                <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full mt-1 inline-block ${filterType === 'RECURRING' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                    {filterType === 'RECURRING' ? 'Filtrado' : 'Click para filtrar'}
                </span>
            </div>
            <div className="bg-emerald-50 p-3 rounded-full text-emerald-600">
                <Repeat size={24} />
            </div>
        </div>

        <div 
            onClick={() => setFilterType(filterType === 'PROJECTS' ? 'ALL' : 'PROJECTS')}
            className={`cursor-pointer bg-white rounded-xl p-5 border shadow-sm flex items-center justify-between transition-all hover:bg-slate-50 ${filterType === 'PROJECTS' ? 'border-amber-500 ring-2 ring-amber-100 bg-amber-50/20' : 'border-slate-200'}`}
        >
            <div>
                <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Proyectos Extra</p>
                <h3 className="text-2xl font-bold text-slate-700">{fmtMoney(totalProjectsRevenue)}</h3>
                <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full mt-1 inline-block ${filterType === 'PROJECTS' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-400'}`}>
                    {filterType === 'PROJECTS' ? 'Filtrado' : 'Click para filtrar'}
                </span>
            </div>
            <div className="bg-amber-50 p-3 rounded-full text-amber-600">
                <Briefcase size={24} />
            </div>
        </div>
      </div>

      {/* Forecast Chart Toggle */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <button 
             onClick={() => setShowForecastChart(!showForecastChart)}
             className="w-full flex items-center justify-between p-4 bg-slate-50 hover:bg-slate-100 transition text-left"
          >
              <span className="font-semibold text-slate-700 flex items-center gap-2">
                  <TrendingUp size={18} className="text-indigo-600"/> Historial y Proyección (18 meses)
              </span>
              <span className="text-xs text-indigo-600 font-medium">{showForecastChart ? 'Ocultar Gráfico' : 'Ver Gráfico'}</span>
          </button>
          
          {showForecastChart && (
              <div className="p-6 h-72 animate-fade-in border-t border-slate-200">
                   <ResponsiveContainer width="100%" height="100%">
                       <AreaChart data={chartData}>
                           <defs>
                               <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                                   <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3}/>
                                   <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                               </linearGradient>
                           </defs>
                           <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                           <XAxis dataKey="name" fontSize={11} axisLine={false} tickLine={false} interval={1} />
                           <YAxis fontSize={11} axisLine={false} tickLine={false} tickFormatter={(val) => `$${(val/1000000).toFixed(1)}M`} />
                           <Tooltip formatter={(value: number) => fmtMoney(value)} />
                           {/* Add a reference line for "Today" could be complex, using dashed line logic by splitting data? 
                               Simplification: Just show one area for now.
                           */}
                           <Area type="monotone" dataKey="Total" stroke="#4f46e5" fillOpacity={1} fill="url(#colorTotal)" strokeWidth={2} />
                       </AreaChart>
                   </ResponsiveContainer>
                   <div className="text-center text-xs text-slate-400 mt-2 flex justify-center gap-4">
                       <span className="flex items-center gap-1"><div className="w-2 h-2 bg-indigo-500 rounded-full"></div>Datos Históricos (-12 meses)</span>
                       <span className="flex items-center gap-1"><div className="w-2 h-2 bg-indigo-300 rounded-full"></div>Proyección Futura (+6 meses)</span>
                   </div>
              </div>
          )}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {filterType !== 'ALL' && (
            <div className="bg-indigo-50 px-6 py-2 text-xs text-indigo-700 flex items-center gap-2 font-medium border-b border-indigo-100">
                <Filter size={12} />
                Filtro activo: {filterType === 'RECURRING' ? 'Solo Clientes Recurrentes' : 'Solo Proyectos Extra'}
                <button onClick={() => setFilterType('ALL')} className="ml-auto hover:underline">Limpiar Filtro</button>
            </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Planif.</th>
                <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Cliente / Estado ({viewMonthLabel})</th>
                <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Contacto</th>
                <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Facturación {viewMonthLabel}</th>
                <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Proyectos Activos</th>
                <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredClients.map(client => {
                 const { isRecurring, effectiveStatus, effectiveAmount, prorrateDays } = getClientMonthData(client);

                 // Proyectos con pagos en este mes (ÚNICA fuente de verdad)
                 // Solo cuenta si el pago tiene monto > 0
                 const clientProjectsThisMonth = projects.filter(p => {
                     if (p.clientId !== client.id) return false;
                     if (!p.payments || p.payments.length === 0) return false;
                     return p.payments.some(payment => {
                         if (!payment.dueDate) return false;
                         if (payment.amount <= 0 && payment.originalAmount <= 0) return false; // Ignorar pagos de $0
                         const payDate = new Date(payment.dueDate);
                         return payDate.getMonth() === viewDate.getMonth() && payDate.getFullYear() === viewDate.getFullYear();
                     });
                 });

                 // Monto de proyectos este mes
                 const projectsMonthAmount = clientProjectsThisMonth.reduce((acc, p) => {
                     const monthPayments = p.payments.filter(payment => {
                         if (!payment.dueDate) return false;
                         const payDate = new Date(payment.dueDate);
                         return payDate.getMonth() === viewDate.getMonth() && payDate.getFullYear() === viewDate.getFullYear();
                     });
                     return acc + monthPayments.reduce((sum, pay) => {
                         return sum + (p.currency === 'UF' ? pay.originalAmount * ufValue : pay.amount);
                     }, 0);
                 }, 0);

                 // Total del cliente este mes
                 const totalClientMonth = effectiveAmount + projectsMonthAmount;
                 const hasRecurringThisMonth = effectiveAmount > 0;
                 const hasProjectsThisMonth = projectsMonthAmount > 0;

                 return (
                <tr key={client.id} className={`hover:bg-slate-50 transition ${hasRecurringThisMonth ? 'bg-white' : 'bg-amber-50/40'}`}>
                   <td className="px-6 py-4">
                     {/* Calendario solo para clientes con fee recurrente */}
                     {isRecurring ? (
                       <button
                          onClick={() => handleOpenScheduleModal(client)}
                          title="Planificar facturación mensual"
                          className={`p-2 rounded-lg border transition-all hover:bg-white hover:shadow-sm ${client.isActive ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-slate-100 border-slate-200 text-slate-400'}`}
                       >
                          <CalendarRange size={18} />
                       </button>
                     ) : (
                       <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-600">
                          <Briefcase size={18} />
                       </div>
                     )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 mb-1">
                        <p className={`font-semibold text-slate-900`}>{client.company}</p>
                        {isRecurring ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-medium border border-blue-200 flex items-center gap-0.5">
                                <Repeat size={8} /> Recurrente
                            </span>
                        ) : (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 font-medium border border-amber-200 flex items-center gap-0.5">
                                <Briefcase size={8} /> Proyecto
                            </span>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        {/* Status badge solo para clientes recurrentes */}
                        {isRecurring && (
                          <div className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full border inline-flex items-center gap-1
                              ${effectiveStatus === 'ACTIVO' ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : ''}
                              ${effectiveStatus === 'NO APLICA' || effectiveStatus === 'INACTIVO' ? 'bg-slate-200 text-slate-500 border-slate-300' : ''}
                              ${effectiveStatus === 'PARCIAL' ? 'bg-amber-100 text-amber-700 border-amber-200' : ''}
                              ${effectiveStatus === 'INICIO' ? 'bg-blue-100 text-blue-700 border-blue-200' : ''}
                          `}>
                              {effectiveStatus === 'INICIO' ? `INICIO (${prorrateDays}d)` : effectiveStatus}
                          </div>
                        )}

                        <button
                            onClick={() => toggleClientActive(client)}
                            className={`p-1 rounded-full transition-colors ${client.isActive ? 'text-emerald-500 hover:bg-emerald-50' : 'text-slate-400 hover:bg-slate-100'}`}
                            title="Switch Master (Global)"
                        >
                            <Power size={12} />
                        </button>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-sm text-slate-600 font-medium">{client.name}</p>
                    <div className="flex items-center gap-1 text-xs text-slate-400 mt-1">
                        <Mail size={12} /> {client.email}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    {totalClientMonth > 0 ? (
                        <div>
                            <span className={`font-mono font-medium text-slate-700`}>
                                {fmtMoney(totalClientMonth)}
                            </span>
                            {/* Desglose si hay fee recurrente Y proyectos */}
                            {effectiveAmount > 0 && projectsMonthAmount > 0 && (
                                <div className="text-[10px] text-slate-400 mt-0.5">
                                   Fee: {fmtMoney(effectiveAmount)} + Proy: {fmtMoney(projectsMonthAmount)}
                                </div>
                            )}
                            {/* Solo mostrar base UF si es recurrente sin proyectos */}
                            {client.currency === 'UF' && effectiveAmount > 0 && projectsMonthAmount === 0 && (
                                <div className="text-[10px] text-slate-400">
                                   Base: {client.originalAmount} UF
                                </div>
                            )}
                            {/* Solo proyectos */}
                            {effectiveAmount === 0 && projectsMonthAmount > 0 && (
                                <div className="text-[10px] text-indigo-500">
                                   Proyecto
                                </div>
                            )}
                        </div>
                    ) : (
                        <span className="text-xs text-slate-400 italic">--</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-1">
                        {clientProjectsThisMonth.length > 0 ? clientProjectsThisMonth.map(p => {
                             // Encontrar el pago de este mes
                             const thisMonthPayment = p.payments.find(payment => {
                                 if (!payment.dueDate) return false;
                                 const payDate = new Date(payment.dueDate);
                                 return payDate.getMonth() === viewDate.getMonth() && payDate.getFullYear() === viewDate.getFullYear();
                             });
                             if (!thisMonthPayment) return null;

                             const displayAmount = p.currency === 'UF'
                                 ? thisMonthPayment.originalAmount * ufValue
                                 : thisMonthPayment.amount;

                             return (
                                <div key={p.id} className="flex items-center gap-2 group">
                                    <button
                                        onClick={() => handleOpenEditProjectModal(p)}
                                        className="text-xs flex-1 flex items-center justify-between bg-white hover:bg-indigo-50 px-2 py-1 rounded border border-slate-200 hover:border-indigo-200 transition text-left"
                                    >
                                        <span className="truncate max-w-[100px]">{p.name}</span>
                                        <div className="flex items-center">
                                            <span className="text-slate-600 ml-2 font-mono font-medium">
                                                {p.currency === 'UF' ? `${thisMonthPayment.originalAmount.toFixed(1)} UF` : fmtMoney(displayAmount)}
                                            </span>
                                            <span className="text-[9px] ml-1 text-indigo-500">({thisMonthPayment.percentage}%)</span>
                                            <PenLine size={10} className="ml-2 text-indigo-400 opacity-0 group-hover:opacity-100" />
                                        </div>
                                    </button>
                                    <button
                                        onClick={() => onDeleteProject(p.id)}
                                        className="p-1 text-slate-300 hover:text-red-500 transition opacity-0 group-hover:opacity-100"
                                        title="Eliminar Proyecto"
                                    >
                                        <Trash2 size={12} />
                                    </button>
                                </div>
                        )}) : <span className="text-xs text-slate-300">--</span>}
                        <button
                            onClick={() => handleOpenProjectModal(client)}
                            className="text-xs text-indigo-600 hover:text-indigo-800 flex items-center gap-1 mt-1 font-medium"
                        >
                            <Plus size={12} /> Sumar Proyecto
                        </button>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                        <button 
                            onClick={() => handleOpenModal(client)}
                            className="text-slate-400 hover:text-indigo-600 p-2 rounded hover:bg-slate-100 transition"
                            title="Editar Datos Cliente"
                        >
                            <Edit2 size={16} />
                        </button>
                        <button 
                            onClick={() => { if(window.confirm('¿Eliminar cliente?')) onDeleteClient(client.id) }}
                            className="text-slate-400 hover:text-red-600 p-2 rounded hover:bg-slate-100 transition"
                            title="Eliminar Cliente"
                        >
                            <Trash2 size={16} />
                        </button>
                    </div>
                  </td>
                </tr>
              )})}
            </tbody>
          </table>
        </div>
      </div>

      {/* Main Client Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 animate-fade-in max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold mb-4 text-slate-800">{editingClient ? 'Editar Cliente' : 'Nuevo Cliente'}</h3>
            <form onSubmit={handleSubmitClient} className="space-y-4">
                {!editingClient && (
                    <div className="bg-slate-100 p-1 rounded-lg flex mb-4">
                        <button type="button" onClick={() => setClientType('monthly')} className={`flex-1 py-2 text-sm font-medium rounded-md transition ${clientType === 'monthly' ? 'bg-white shadow text-indigo-700' : 'text-slate-500'}`}>
                            Recurrente (Fee)
                        </button>
                        <button type="button" onClick={() => setClientType('one-off')} className={`flex-1 py-2 text-sm font-medium rounded-md transition ${clientType === 'one-off' ? 'bg-white shadow text-amber-700' : 'text-slate-500'}`}>
                            Proyecto Único
                        </button>
                    </div>
                )}
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Empresa</label>
                        <input required type="text" className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500" value={formData.company} onChange={e => setFormData({...formData, company: e.target.value})} />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Contacto</label>
                        <input required type="text" className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                        <input required type="email" className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
                    </div>
                     <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Teléfono</label>
                        <input type="text" className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
                    </div>
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Fecha de Inicio del Servicio</label>
                    <input type="date" className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500" value={formData.onboardingDate || ''} onChange={e => setFormData({...formData, onboardingDate: e.target.value})} />
                    <p className="text-[10px] text-slate-400 mt-1">Desde cuándo comenzó el cliente con el servicio</p>
                </div>

                {clientType === 'monthly' ? (
                    <div className="bg-indigo-50/50 p-4 rounded-lg border border-indigo-100">
                        <div className="flex justify-between items-center mb-2">
                            <label className="block text-xs font-medium text-indigo-700">Fee Mensual Recurrente</label>
                            <div className="flex bg-white rounded border border-indigo-200 overflow-hidden">
                                <button type="button" onClick={() => setFormData({...formData, currency: 'CLP'})} className={`px-2 py-0.5 text-[10px] ${formData.currency === 'CLP' ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:bg-indigo-50'}`}>CLP</button>
                                <button type="button" onClick={() => setFormData({...formData, currency: 'UF'})} className={`px-2 py-0.5 text-[10px] ${formData.currency === 'UF' ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:bg-indigo-50'}`}>UF</button>
                            </div>
                        </div>
                        <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">{formData.currency === 'UF' ? 'UF' : '$'}</span>
                            <input required type="number" step="0.01" className="w-full border p-2 pl-8 rounded focus:ring-2 focus:ring-indigo-500" value={formData.originalAmount} onChange={e => setFormData({...formData, originalAmount: Number(e.target.value)})} />
                        </div>
                        {formData.currency === 'UF' && (
                             <p className="text-[10px] text-indigo-500 mt-1 text-right">≈ {fmtMoney(Number(formData.originalAmount || 0) * ufValue)} CLP</p>
                        )}
                    </div>
                ) : (
                    <div className="bg-amber-50 p-4 rounded-lg border border-amber-100 space-y-3">
                        <p className="text-xs text-amber-800 font-semibold flex items-center gap-1"><Briefcase size={12}/> Detalles del Proyecto Inicial</p>
                        <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">Nombre del Proyecto</label>
                            <input required type="text" className="w-full border p-2 rounded" value={oneOffProjectData.name} onChange={e => setOneOffProjectData({...oneOffProjectData, name: e.target.value})} />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1">Monto Total ({oneOffProjectData.currency})</label>
                                 <div className="flex bg-white rounded border border-slate-300 overflow-hidden mb-1 w-fit">
                                    <button type="button" onClick={() => setOneOffProjectData({...oneOffProjectData, currency: 'CLP'})} className={`px-2 py-0.5 text-[10px] ${oneOffProjectData.currency === 'CLP' ? 'bg-amber-600 text-white' : 'text-slate-500 hover:bg-amber-50'}`}>CLP</button>
                                    <button type="button" onClick={() => setOneOffProjectData({...oneOffProjectData, currency: 'UF'})} className={`px-2 py-0.5 text-[10px] ${oneOffProjectData.currency === 'UF' ? 'bg-amber-600 text-white' : 'text-slate-500 hover:bg-amber-50'}`}>UF</button>
                                </div>
                                <input required type="number" step="0.01" className="w-full border p-2 rounded" value={oneOffProjectData.originalAmount} onChange={e => setOneOffProjectData({...oneOffProjectData, originalAmount: Number(e.target.value)})} />
                                {oneOffProjectData.currency === 'UF' && oneOffProjectData.originalAmount > 0 && (
                                    <p className="text-[10px] text-amber-600 mt-1">≈ {fmtMoney(oneOffProjectData.originalAmount * ufValue)} CLP</p>
                                )}
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1">Fecha Cobro (Default)</label>
                                <input required type="date" className="w-full border p-2 rounded" value={oneOffProjectData.dueDate} onChange={e => setOneOffProjectData({...oneOffProjectData, dueDate: e.target.value})} />
                                <p className="text-[9px] text-slate-400 mt-1">Usada si no configuras cuotas</p>
                            </div>
                        </div>

                        {/* Sección de Cuotas de Pago para Proyecto Único */}
                        <div className="border-t border-amber-200 pt-3 mt-3">
                            <div className="flex items-center justify-between mb-2">
                                <label className="text-xs font-bold text-amber-800 uppercase tracking-wide">Cuotas de Pago</label>
                                <button
                                    type="button"
                                    onClick={addOneOffPayment}
                                    disabled={oneOffProjectData.payments.reduce((sum, p) => sum + p.percentage, 0) >= 100 || oneOffProjectData.originalAmount <= 0}
                                    className="text-[10px] bg-amber-100 text-amber-700 px-2 py-1 rounded hover:bg-amber-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                                >
                                    <Plus size={10} /> Agregar Cuota
                                </button>
                            </div>
                            {oneOffProjectData.payments.length === 0 ? (
                                <p className="text-[10px] text-amber-600 italic text-center py-2 bg-amber-100/50 rounded">
                                    Sin cuotas configuradas. Se creará un pago único (100%) con la fecha indicada arriba.
                                </p>
                            ) : (
                                <div className="space-y-2">
                                    {oneOffProjectData.payments.map((payment, idx) => (
                                        <div key={idx} className="bg-white p-2 rounded border border-amber-200 flex items-center gap-2">
                                            <div className="w-14">
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max="100"
                                                    value={payment.percentage}
                                                    onChange={e => updateOneOffPayment(idx, 'percentage', Number(e.target.value))}
                                                    className="w-full border border-amber-300 rounded p-1 text-xs text-center font-bold"
                                                />
                                                <span className="text-[9px] text-amber-500 block text-center">%</span>
                                            </div>
                                            <div className="flex-1">
                                                <input
                                                    type="date"
                                                    value={payment.dueDate}
                                                    onChange={e => updateOneOffPayment(idx, 'dueDate', e.target.value)}
                                                    className="w-full border border-amber-300 rounded p-1 text-xs"
                                                />
                                            </div>
                                            <div className="w-20 text-right">
                                                <span className="text-[10px] font-mono text-amber-700">
                                                    {oneOffProjectData.currency === 'UF' ? `${payment.originalAmount.toFixed(1)} UF` : fmtMoney(payment.originalAmount)}
                                                </span>
                                            </div>
                                            <button type="button" onClick={() => removeOneOffPayment(idx)} className="text-amber-400 hover:text-red-500">
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                    ))}
                                    {oneOffProjectData.payments.reduce((sum, p) => sum + p.percentage, 0) !== 100 && (
                                        <p className="text-[9px] text-amber-700 text-right font-medium">
                                            Total: {oneOffProjectData.payments.reduce((sum, p) => sum + p.percentage, 0)}% - Falta {100 - oneOffProjectData.payments.reduce((sum, p) => sum + p.percentage, 0)}%
                                        </p>
                                    )}
                                    {oneOffProjectData.payments.reduce((sum, p) => sum + p.percentage, 0) === 100 && (
                                        <p className="text-[9px] text-emerald-600 text-right font-medium flex items-center justify-end gap-1">
                                            <CheckCircle2 size={10} /> Total: 100% configurado
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                )}
                
                <div className="flex justify-end gap-2 mt-6">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded">Cancelar</button>
                    <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700">Guardar</button>
                </div>
            </form>
          </div>
        </div>
      )}

      {/* Monthly Planning Modal (Schedule) */}
      {isScheduleModalOpen && schedulingClient && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full p-6 animate-fade-in relative max-h-[90vh] overflow-y-auto">
                 <button onClick={() => setIsScheduleModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600"><X size={20}/></button>
                 
                 <div className="mb-6">
                     <h3 className="text-xl font-bold text-slate-800">Planificación de Facturación</h3>
                     <p className="text-sm text-slate-500">Ajusta el cobro mensual para <span className="font-semibold text-indigo-600">{schedulingClient.company}</span></p>
                 </div>

                 {/* Current Base Value Info */}
                 <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-100 mb-6 flex flex-wrap justify-between items-center gap-4">
                     <div>
                        <span className="text-xs text-indigo-400 uppercase font-semibold">Valor Base (Contrato)</span>
                        <div className="text-xl font-bold text-indigo-900">
                             {schedulingClient.currency === 'UF' ? `${schedulingClient.originalAmount} UF` : fmtMoney(schedulingClient.monthlyFee)}
                        </div>
                        {schedulingClient.currency === 'UF' && (
                            <div className="text-xs text-indigo-600">
                                ≈ {fmtMoney(schedulingClient.originalAmount * ufValue)} CLP (Hoy)
                            </div>
                        )}
                     </div>
                     <div className="text-right">
                         <span className="text-xs text-slate-500">Valor UF utilizado</span>
                         <div className="font-mono text-slate-700 font-bold">{fmtMoney(ufValue)}</div>
                     </div>
                 </div>

                 <div className="space-y-4">
                     {getYearMonths().map((month, index) => {
                         const adjustment = schedulingClient.billingSchedule?.[month.key];
                         let status = adjustment?.status || (schedulingClient.isActive ? 'FULL' : 'NOT_APPLICABLE');
                         let daysActive = adjustment?.daysActive || 15;
                         let customAmount = adjustment?.customAmount || schedulingClient.originalAmount;

                         const baseAmount = schedulingClient.currency === 'UF' ? schedulingClient.originalAmount * ufValue : schedulingClient.monthlyFee;

                         let estimated = baseAmount;
                         let mathExplanation = "";

                         if (status === 'NOT_APPLICABLE') {
                             estimated = 0;
                             mathExplanation = "No Aplica (0%)";
                         } else if (status === 'PARTIAL') {
                             estimated = (baseAmount / 30) * daysActive;
                             mathExplanation = `${fmtMoney(baseAmount/30)} /día × ${daysActive} días`;
                         } else if (status === 'CUSTOM') {
                             estimated = schedulingClient.currency === 'UF' ? customAmount * ufValue : customAmount;
                             mathExplanation = schedulingClient.currency === 'UF' ? `${customAmount} UF (monto real)` : "Monto real ingresado";
                         } else {
                             mathExplanation = "Mes Completo";
                         }

                         return (
                             <div key={month.key} className={`p-4 border rounded-lg hover:border-indigo-300 transition shadow-sm ${status === 'NOT_APPLICABLE' ? 'bg-slate-50' : status === 'CUSTOM' ? 'bg-purple-50 border-purple-200' : month.isCurrent ? 'bg-indigo-50 border-indigo-300' : month.isPast ? 'bg-slate-50/50' : 'bg-white'}`}>
                                 <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between mb-3">
                                     <div className="w-36">
                                         <div className="flex items-center gap-2">
                                             <span className="font-bold text-slate-800 capitalize text-lg">{month.label}</span>
                                             {month.isCurrent && <span className="text-[9px] px-1.5 py-0.5 bg-indigo-600 text-white rounded-full font-bold">HOY</span>}
                                             {month.isPast && !month.isCurrent && <span className="text-[9px] px-1.5 py-0.5 bg-slate-300 text-slate-600 rounded-full">Pasado</span>}
                                         </div>
                                     </div>

                                     <div className="flex-1 flex gap-2 w-full sm:w-auto">
                                         <select
                                            className={`flex-1 border text-sm rounded p-2 focus:ring-2 focus:ring-indigo-500 font-medium ${status === 'NOT_APPLICABLE' ? 'bg-slate-100 text-slate-500' : status === 'PARTIAL' ? 'bg-amber-50 text-amber-800 border-amber-200' : status === 'CUSTOM' ? 'bg-purple-50 text-purple-800 border-purple-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}
                                            value={status}
                                            onChange={(e) => handleUpdateSchedule(schedulingClient, month.key, { status: e.target.value as any, daysActive, customAmount })}
                                         >
                                             <option value="FULL">Cobro Completo ({schedulingClient.currency === 'UF' ? `${schedulingClient.originalAmount} UF` : fmtMoney(schedulingClient.monthlyFee)})</option>
                                             <option value="CUSTOM">Monto Diferente ({schedulingClient.currency})</option>
                                             <option value="PARTIAL">Prorrateo (Días)</option>
                                             <option value="NOT_APPLICABLE">No Aplica (Sin Cobro)</option>
                                         </select>
                                     </div>
                                 </div>

                                 {/* Custom Amount Controls */}
                                 {status === 'CUSTOM' && (
                                     <div className="bg-purple-50 rounded-lg p-3 border border-purple-100 flex flex-col sm:flex-row items-center gap-4 animate-fade-in">
                                         <div className="flex items-center gap-2">
                                            <label className="text-xs font-bold text-purple-800 uppercase whitespace-nowrap">
                                                Monto Real ({schedulingClient.currency}):
                                            </label>
                                            <input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                className="w-28 border border-purple-300 rounded p-1.5 text-center font-bold text-purple-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                                                value={customAmount}
                                                onChange={(e) => handleUpdateSchedule(schedulingClient, month.key, { status: 'CUSTOM', customAmount: Number(e.target.value) })}
                                            />
                                         </div>
                                         <div className="h-8 w-px bg-purple-200 hidden sm:block"></div>
                                         <div className="flex-1 text-center sm:text-left">
                                             <div className="text-[10px] text-purple-600">
                                                 {customAmount > schedulingClient.originalAmount ? '↑ Mayor al base' : customAmount < schedulingClient.originalAmount ? '↓ Menor al base' : '= Igual al base'}
                                             </div>
                                             <div className="font-mono text-sm text-purple-900">
                                                 {schedulingClient.currency === 'UF' && <span>≈ <span className="font-bold">{fmtMoney(customAmount * ufValue)}</span> CLP</span>}
                                                 {schedulingClient.currency === 'CLP' && <span className="font-bold">{fmtMoney(customAmount)}</span>}
                                             </div>
                                         </div>
                                     </div>
                                 )}

                                 {/* Partial Logic Controls & Feedback */}
                                 {status === 'PARTIAL' && (
                                     <div className="bg-amber-50 rounded-lg p-3 border border-amber-100 flex flex-col sm:flex-row items-center gap-4 animate-fade-in">
                                         <div className="flex items-center gap-2">
                                            <label className="text-xs font-bold text-amber-800 uppercase whitespace-nowrap">Días a facturar:</label>
                                            <input
                                                type="number"
                                                min="1" max="31"
                                                className="w-20 border border-amber-300 rounded p-1.5 text-center font-bold text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                                                value={daysActive}
                                                onChange={(e) => handleUpdateSchedule(schedulingClient, month.key, { status: 'PARTIAL', daysActive: Number(e.target.value) })}
                                            />
                                         </div>
                                         <div className="h-8 w-px bg-amber-200 hidden sm:block"></div>
                                         <div className="flex-1 text-center sm:text-left">
                                             <div className="text-[10px] text-amber-600 flex items-center gap-1 justify-center sm:justify-start">
                                                 <Calculator size={10} /> Cálculo Estimado (UF Actual)
                                             </div>
                                             <div className="font-mono text-sm text-amber-900">
                                                 {mathExplanation} = <span className="font-bold">{fmtMoney(estimated)}</span>
                                             </div>
                                         </div>
                                     </div>
                                 )}

                                 {status !== 'PARTIAL' && status !== 'CUSTOM' && (
                                     <div className="flex justify-between items-center mt-2 pt-2 border-t border-slate-200/50">
                                         <span className="text-xs text-slate-400">{mathExplanation}</span>
                                         <span className={`font-mono font-bold text-sm ${status === 'NOT_APPLICABLE' ? 'text-slate-300' : 'text-slate-800'}`}>
                                             {fmtMoney(estimated)}
                                         </span>
                                     </div>
                                 )}
                             </div>
                         );
                     })}
                 </div>

                 <div className="mt-6 flex justify-end">
                     <button onClick={() => setIsScheduleModalOpen(false)} className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium">
                         Listo
                     </button>
                 </div>
              </div>
          </div>
      )}
      
      {/* QUICK PROJECTS MODAL & EDIT PROJECT MODAL */}
      {isProjectModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
             <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 animate-fade-in max-h-[90vh] overflow-y-auto">
                 <h3 className="text-lg font-bold mb-1 text-slate-800">Nuevo Proyecto Extra</h3>
                 {selectedClientForProject ? (
                     <p className="text-xs text-slate-500 mb-4">Para: <span className="font-semibold text-indigo-600">{selectedClientForProject.company}</span></p>
                 ) : (
                     <p className="text-xs text-slate-500 mb-4">Selecciona un cliente existente</p>
                 )}
                 <form onSubmit={handleSubmitQuickProject} className="space-y-4">
                    {/* Selector de Cliente - solo si no hay cliente preseleccionado */}
                    {!selectedClientForProject && (
                        <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">Cliente *</label>
                            <select
                                required
                                className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500"
                                value=""
                                onChange={e => {
                                    const client = clients.find(c => c.id === e.target.value);
                                    if (client) setSelectedClientForProject(client);
                                }}
                            >
                                <option value="">Seleccionar cliente...</option>
                                {clients.sort((a, b) => a.company.localeCompare(b.company)).map(c => (
                                    <option key={c.id} value={c.id}>{c.company} - {c.name}</option>
                                ))}
                            </select>
                        </div>
                    )}
                    <div>
                         <label className="block text-xs font-medium text-slate-700 mb-1">Nombre Proyecto</label>
                         <input required type="text" placeholder="Ej: Rediseño Landing" className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500" value={quickProjectData.name} onChange={e => setQuickProjectData({...quickProjectData, name: e.target.value})} />
                    </div>
                    <div>
                         <label className="block text-xs font-medium text-slate-700 mb-1">Tipo de Servicio</label>
                         <select className="w-full border p-2 rounded" value={quickProjectData.serviceType} onChange={e => setQuickProjectData({...quickProjectData, serviceType: e.target.value as ServiceType})}>
                             {Object.values(ServiceType).map(s => <option key={s} value={s}>{s}</option>)}
                         </select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                             <div className="flex justify-between items-center mb-1">
                                <label className="block text-xs font-medium text-slate-700">Monto</label>
                                <div className="flex bg-slate-100 rounded border border-slate-200 overflow-hidden">
                                    <button type="button" onClick={() => setQuickProjectData({...quickProjectData, currency: 'CLP'})} className={`px-1.5 py-0.5 text-[10px] ${quickProjectData.currency === 'CLP' ? 'bg-indigo-600 text-white' : 'text-slate-500'}`}>CLP</button>
                                    <button type="button" onClick={() => setQuickProjectData({...quickProjectData, currency: 'UF'})} className={`px-1.5 py-0.5 text-[10px] ${quickProjectData.currency === 'UF' ? 'bg-indigo-600 text-white' : 'text-slate-500'}`}>UF</button>
                                </div>
                             </div>
                             <input required type="number" step="0.01" className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500" value={quickProjectData.originalAmount} onChange={e => setQuickProjectData({...quickProjectData, originalAmount: Number(e.target.value)})} />
                        </div>
                        <div>
                             <label className="block text-xs font-medium text-slate-700 mb-1">Fecha Cobro</label>
                             <input required type="date" className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500" value={quickProjectData.dueDate} onChange={e => setQuickProjectData({...quickProjectData, dueDate: e.target.value})} />
                        </div>
                    </div>
                    {quickProjectData.currency === 'UF' && (
                         <p className="text-[10px] text-indigo-500 text-right">≈ {fmtMoney(Number(quickProjectData.originalAmount || 0) * ufValue)} CLP</p>
                    )}

                    {/* Sección de Cuotas de Pago */}
                    <div className="border-t border-slate-200 pt-3 mt-3">
                        <div className="flex items-center justify-between mb-2">
                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Cuotas de Pago</label>
                            <button
                                type="button"
                                onClick={addQuickPayment}
                                disabled={quickProjectData.payments.reduce((sum, p) => sum + p.percentage, 0) >= 100 || quickProjectData.originalAmount <= 0}
                                className="text-[10px] bg-indigo-100 text-indigo-700 px-2 py-1 rounded hover:bg-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                            >
                                <Plus size={10} /> Agregar
                            </button>
                        </div>
                        {quickProjectData.payments.length === 0 ? (
                            <p className="text-[10px] text-slate-400 italic text-center py-1">
                                Sin cuotas configuradas. Se creará un pago único (100%) con la fecha indicada.
                            </p>
                        ) : (
                            <div className="space-y-2">
                                {quickProjectData.payments.map((payment, idx) => (
                                    <div key={idx} className={`p-2 rounded border flex flex-col gap-2 ${payment.status === 'PAID' ? 'bg-emerald-50 border-emerald-200' : payment.status === 'INVOICED' ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-200'}`}>
                                        <div className="flex items-center gap-2">
                                            <div className="w-14">
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max="100"
                                                    value={payment.percentage}
                                                    onChange={e => updateQuickPayment(idx, 'percentage', Number(e.target.value))}
                                                    className="w-full border rounded p-1 text-xs text-center font-bold"
                                                />
                                                <span className="text-[9px] text-slate-400 block text-center">%</span>
                                            </div>
                                            <div className="flex-1">
                                                <input
                                                    type="date"
                                                    value={payment.dueDate}
                                                    onChange={e => updateQuickPayment(idx, 'dueDate', e.target.value)}
                                                    className="w-full border rounded p-1 text-xs"
                                                />
                                            </div>
                                            <div className="w-20 text-right">
                                                <span className="text-[10px] font-mono text-slate-600">
                                                    {quickProjectData.currency === 'UF' ? `${payment.originalAmount.toFixed(1)} UF` : fmtMoney(payment.originalAmount)}
                                                </span>
                                            </div>
                                            <button type="button" onClick={() => removeQuickPayment(idx)} className="text-slate-400 hover:text-red-500">
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                        {/* Selector de Estado - útil para cargar proyectos históricos ya pagados */}
                                        <div className="flex items-center gap-2 pl-1">
                                            <span className="text-[9px] text-slate-500 font-medium">Estado:</span>
                                            <div className="flex gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => updateQuickPayment(idx, 'status', 'PENDING')}
                                                    className={`px-2 py-0.5 text-[9px] rounded border transition ${payment.status === 'PENDING' ? 'bg-slate-600 text-white border-slate-600' : 'bg-white text-slate-500 border-slate-300 hover:bg-slate-50'}`}
                                                >
                                                    Pendiente
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => updateQuickPayment(idx, 'status', 'INVOICED')}
                                                    className={`px-2 py-0.5 text-[9px] rounded border transition ${payment.status === 'INVOICED' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-slate-500 border-slate-300 hover:bg-amber-50'}`}
                                                >
                                                    Facturado
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => updateQuickPayment(idx, 'status', 'PAID')}
                                                    className={`px-2 py-0.5 text-[9px] rounded border transition ${payment.status === 'PAID' ? 'bg-emerald-500 text-white border-emerald-500' : 'bg-white text-slate-500 border-slate-300 hover:bg-emerald-50'}`}
                                                >
                                                    Pagado
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {quickProjectData.payments.reduce((sum, p) => sum + p.percentage, 0) !== 100 && (
                                    <p className="text-[9px] text-amber-600 text-right">
                                        Total: {quickProjectData.payments.reduce((sum, p) => sum + p.percentage, 0)}% - Falta {100 - quickProjectData.payments.reduce((sum, p) => sum + p.percentage, 0)}%
                                    </p>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="flex justify-end gap-2 mt-4">
                        <button type="button" onClick={() => setIsProjectModalOpen(false)} className="px-3 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded">Cancelar</button>
                        <button type="submit" className="px-3 py-2 bg-indigo-600 text-white text-xs rounded hover:bg-indigo-700">Crear Proyecto</button>
                    </div>
                 </form>
             </div>
          </div>
      )}

      {isEditProjectModalOpen && editingProject && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
             <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 animate-fade-in max-h-[90vh] overflow-y-auto">
                 <h3 className="text-lg font-bold mb-1 text-slate-800">Editar Proyecto</h3>
                 <p className="text-sm font-semibold text-indigo-600 mb-4">{editingProject.name}</p>
                 <form onSubmit={handleSubmitEditProject} className="space-y-4">
                    <div>
                         <label className="block text-xs font-medium text-slate-700 mb-1">Estado</label>
                         <select className="w-full border p-2 rounded" value={editProjectData.status} onChange={e => setEditProjectData({...editProjectData, status: e.target.value as ProjectStatus})}>
                             {Object.values(ProjectStatus).map(s => <option key={s} value={s}>{s}</option>)}
                         </select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                             <label className="block text-xs font-medium text-slate-700 mb-1">Fecha Cobro</label>
                             <input required type="date" className="w-full border p-2 rounded" value={editProjectData.dueDate} onChange={e => setEditProjectData({...editProjectData, dueDate: e.target.value})} />
                        </div>
                        <div>
                             <div className="flex justify-between items-center mb-1">
                                <label className="block text-xs font-medium text-slate-700">Monto</label>
                                <div className="flex bg-slate-100 rounded border border-slate-200 overflow-hidden">
                                    <button type="button" onClick={() => setEditProjectData({...editProjectData, currency: 'CLP'})} className={`px-1 text-[9px] ${editProjectData.currency === 'CLP' ? 'bg-indigo-600 text-white' : 'text-slate-500'}`}>CLP</button>
                                    <button type="button" onClick={() => setEditProjectData({...editProjectData, currency: 'UF'})} className={`px-1 text-[9px] ${editProjectData.currency === 'UF' ? 'bg-indigo-600 text-white' : 'text-slate-500'}`}>UF</button>
                                </div>
                             </div>
                             <input required type="number" step="0.01" className="w-full border p-2 rounded" value={editProjectData.originalAmount} onChange={e => setEditProjectData({...editProjectData, originalAmount: Number(e.target.value)})} />
                        </div>
                    </div>
                     {editProjectData.currency === 'UF' && (
                         <p className="text-[10px] text-indigo-500 text-right">≈ {fmtMoney(Number(editProjectData.originalAmount || 0) * ufValue)} CLP</p>
                    )}

                    {/* Sección de Pagos Divididos */}
                    <div className="border-t border-slate-200 pt-4 mt-4">
                        <div className="flex items-center justify-between mb-3">
                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Cuotas de Pago</label>
                            <button
                                type="button"
                                onClick={addPayment}
                                disabled={editProjectData.payments.reduce((sum, p) => sum + p.percentage, 0) >= 100}
                                className="text-[10px] bg-indigo-100 text-indigo-700 px-2 py-1 rounded hover:bg-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                            >
                                <Plus size={10} /> Agregar Cuota
                            </button>
                        </div>

                        {editProjectData.payments.length === 0 ? (
                            <p className="text-[10px] text-slate-400 italic text-center py-2">
                                Sin cuotas configuradas. Se creará un pago único (100%) con la fecha indicada.
                            </p>
                        ) : (
                            <div className="space-y-2">
                                {editProjectData.payments.map((payment, idx) => (
                                    <div key={idx} className={`p-2 rounded border flex flex-col gap-2 ${payment.status === 'PAID' ? 'bg-emerald-50 border-emerald-200' : payment.status === 'INVOICED' ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-200'}`}>
                                        <div className="flex items-center gap-2">
                                            <div className="flex-shrink-0 w-14">
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max="100"
                                                    value={payment.percentage}
                                                    onChange={e => updatePayment(idx, 'percentage', Number(e.target.value))}
                                                    className="w-full border rounded p-1 text-xs text-center font-bold"
                                                />
                                                <span className="text-[9px] text-slate-400 block text-center">%</span>
                                            </div>
                                            <div className="flex-1">
                                                <input
                                                    type="date"
                                                    value={payment.dueDate}
                                                    onChange={e => updatePayment(idx, 'dueDate', e.target.value)}
                                                    className="w-full border rounded p-1 text-xs"
                                                />
                                                <span className="text-[9px] text-slate-400 block">Fecha de cobro</span>
                                            </div>
                                            <div className="flex-shrink-0 text-right w-20">
                                                <span className="text-xs font-mono font-semibold text-slate-700 block">
                                                    {editProjectData.currency === 'UF'
                                                        ? `${payment.originalAmount.toFixed(1)} UF`
                                                        : fmtMoney(payment.originalAmount)
                                                    }
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => removePayment(idx)}
                                                className="text-slate-400 hover:text-red-500 p-1"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                        {/* Selector de Estado de Pago */}
                                        <div className="flex items-center gap-2 pl-1">
                                            <span className="text-[9px] text-slate-500 font-medium">Estado:</span>
                                            <div className="flex gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => updatePayment(idx, 'status', 'PENDING')}
                                                    className={`px-2 py-0.5 text-[9px] rounded border transition ${payment.status === 'PENDING' ? 'bg-slate-600 text-white border-slate-600' : 'bg-white text-slate-500 border-slate-300 hover:bg-slate-50'}`}
                                                >
                                                    Pendiente
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => updatePayment(idx, 'status', 'INVOICED')}
                                                    className={`px-2 py-0.5 text-[9px] rounded border transition ${payment.status === 'INVOICED' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-slate-500 border-slate-300 hover:bg-amber-50'}`}
                                                >
                                                    Facturado
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => updatePayment(idx, 'status', 'PAID')}
                                                    className={`px-2 py-0.5 text-[9px] rounded border transition ${payment.status === 'PAID' ? 'bg-emerald-500 text-white border-emerald-500' : 'bg-white text-slate-500 border-slate-300 hover:bg-emerald-50'}`}
                                                >
                                                    Pagado
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                <div className="flex justify-between text-[10px] text-slate-500 pt-1">
                                    <span>Total: {editProjectData.payments.reduce((sum, p) => sum + p.percentage, 0)}%</span>
                                    {editProjectData.payments.reduce((sum, p) => sum + p.percentage, 0) !== 100 && (
                                        <span className="text-amber-600 font-medium">
                                            Falta {100 - editProjectData.payments.reduce((sum, p) => sum + p.percentage, 0)}%
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex justify-end gap-2 mt-4">
                        <button type="button" onClick={() => setIsEditProjectModalOpen(false)} className="px-3 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded">Cancelar</button>
                        <button type="submit" className="px-3 py-2 bg-indigo-600 text-white text-xs rounded hover:bg-indigo-700">Guardar Cambios</button>
                    </div>
                 </form>
             </div>
          </div>
      )}
    </div>
  );
};
