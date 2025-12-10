
import React, { useState, useMemo } from 'react';
import { Client, Project, ProjectStatus } from '../types';
import { Calendar as CalendarIcon, TrendingUp, ChevronLeft, ChevronRight, Briefcase, Users, DollarSign, Wallet } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface FinanceForecastProps {
  clients: Client[];
  projects: Project[];
  ufValue: number;
}

export const FinanceForecast: React.FC<FinanceForecastProps> = ({ clients, projects, ufValue }) => {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());

  const currentDate = new Date(selectedYear, selectedMonth, 1);
  const handleMonthSelect = (year: number, month: number) => {
    setSelectedYear(year);
    setSelectedMonth(month);
  };
  const handleYearChange = (year: number) => setSelectedYear(year);

  const monthName = currentDate.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  const monthKey = selectedMonth;
  const yearKey = selectedYear;

  const MONTH_NAMES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const todayDate = new Date();
  const todayYear = todayDate.getFullYear();
  const todayMonth = todayDate.getMonth();
  
  // Currency formatter (CLP style)
  const fmtMoney = (amount: number) => {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(amount);
  };

  // Helper to calculate fee for a specific client in a specific month
  const calculateClientFee = (client: Client, y: number, m: number) => {
      // Determine the Base Monthly Fee in CLP.
      // If client is in UF, we use the current global UF Value to calculate "Today's value" or "Projected Value".
      // This makes the forecast dynamic to UF changes.
      const baseFeeCLP = client.currency === 'UF' ? client.originalAmount * ufValue : client.monthlyFee;

      const key = `${y}-${m}`;
      const adjustment = client.billingSchedule?.[key];

      // LOGIC OVERHAUL:
      // 1. If explicit adjustment exists for this month, use it. This overrides global active/inactive.
      // 2. If no adjustment exists, fall back to global 'isActive' status.

      if (adjustment) {
          if (adjustment.status === 'PAUSED') return 0;
          if (adjustment.status === 'PARTIAL') {
              const days = adjustment.daysActive || 15;
              // Standard Agency Proration: Fee / 30 * Days
              return (baseFeeCLP / 30) * days;
          }
          if (adjustment.status === 'FULL') return baseFeeCLP;
      }

      // Fallback if no specific schedule set for this month
      if (!client.isActive) return 0;
      
      return baseFeeCLP;
  };

  const calculateClientStatusLabel = (client: Client, y: number, m: number) => {
      const key = `${y}-${m}`;
      const adjustment = client.billingSchedule?.[key];
      
      if (adjustment) {
          if (adjustment.status === 'PAUSED') return 'Pausado (Mes)';
          if (adjustment.status === 'PARTIAL') return `Parcial (${adjustment.daysActive}d)`;
          if (adjustment.status === 'FULL') return 'Completo (Mes)';
      }
      return client.isActive ? 'Activo' : 'Inactivo';
  };

  // 1. Calculate Recurring Income (Fee Mensual) for CURRENT VIEW
  const activeClientsInMonth = clients.map(c => ({
      ...c,
      calculatedFee: calculateClientFee(c, yearKey, monthKey),
      statusLabel: calculateClientStatusLabel(c, yearKey, monthKey)
  })).filter(c => c.calculatedFee > 0);

  const monthlyRecurring = activeClientsInMonth.reduce((acc, c) => acc + c.calculatedFee, 0);

  // 2. Calculate Project Income (One-off) for the DISPLAYED month - SOLO usa payments configurados
  const projectsInMonth = projects.filter(p => {
    if (!p.payments || p.payments.length === 0) return false;
    return p.payments.some(pay => {
      if (!pay.dueDate) return false;
      const payDate = new Date(pay.dueDate);
      return payDate.getMonth() === monthKey && payDate.getFullYear() === yearKey;
    });
  }).map(p => {
    // Sumar solo los pagos de este mes
    const monthPayments = p.payments.filter(pay => {
      if (!pay.dueDate) return false;
      const payDate = new Date(pay.dueDate);
      return payDate.getMonth() === monthKey && payDate.getFullYear() === yearKey;
    });
    const calculatedBudget = monthPayments.reduce((sum, pay) =>
      sum + (p.currency === 'UF' ? pay.originalAmount * ufValue : pay.amount), 0);
    return { ...p, calculatedBudget };
  });

  const monthlyProjectsRevenue = projectsInMonth.reduce((acc, p) => acc + p.calculatedBudget, 0);
  const totalMonthRevenue = monthlyRecurring + monthlyProjectsRevenue;

  // Chart Data: 6 Month Projection starting from current view
  const chartData = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(yearKey, monthKey + i, 1);
    const mName = d.toLocaleDateString('es-ES', { month: 'short' });
    const y = d.getFullYear();
    const m = d.getMonth();

    // Recurring sum with schedule logic
    const rec = clients.reduce((acc, c) => acc + calculateClientFee(c, y, m), 0);

    // Projects - SOLO usa payments configurados
    const proj = projects.reduce((acc, p) => {
      if (!p.payments || p.payments.length === 0) return acc;
      const monthPayments = p.payments.filter(pay => {
        if (!pay.dueDate) return false;
        const payDate = new Date(pay.dueDate);
        return payDate.getMonth() === m && payDate.getFullYear() === y;
      });
      return acc + monthPayments.reduce((sum, pay) =>
        sum + (p.currency === 'UF' ? pay.originalAmount * ufValue : pay.amount), 0);
    }, 0);

    return {
      name: mName,
      Recurrente: rec,
      Proyectos: proj,
      Total: rec + proj
    };
  });

  // Yearly month data for selector - SOLO usa payments configurados
  const yearlyMonthData = useMemo(() => {
    return Array.from({ length: 12 }, (_, monthIndex) => {
      const y = selectedYear;
      const m = monthIndex;

      const rec = clients.reduce((acc, c) => acc + calculateClientFee(c, y, m), 0);
      const proj = projects.reduce((acc, p) => {
        if (!p.payments || p.payments.length === 0) return acc;
        const monthPayments = p.payments.filter(pay => {
          if (!pay.dueDate) return false;
          const payDate = new Date(pay.dueDate);
          return payDate.getMonth() === m && payDate.getFullYear() === y;
        });
        return acc + monthPayments.reduce((sum, pay) =>
          sum + (p.currency === 'UF' ? pay.originalAmount * ufValue : pay.amount), 0);
      }, 0);

      return { month: m, year: y, label: MONTH_NAMES[m], revenue: rec + proj };
    });
  }, [clients, projects, selectedYear, ufValue]);

  return (
    <div className="space-y-6 animate-fade-in max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Wallet className="text-indigo-600" /> Flujo de Caja
          </h2>
          <p className="text-sm text-slate-500">Proyección basada en UF actual: <span className="font-bold text-slate-700">{fmtMoney(ufValue)}</span></p>
        </div>
      </div>

      {/* Year/Month Selector */}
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
            const isFuture = md.year > todayYear || (md.year === todayYear && md.month > todayMonth);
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
            } else {
              // Future months - lighter styling
              if (md.revenue > 0) colorClass = 'bg-indigo-100 text-indigo-600 border-indigo-200';
            }

            return (
              <button
                key={md.month}
                onClick={() => handleMonthSelect(selectedYear, md.month)}
                className={`relative p-2 rounded-lg border-2 transition-all text-center ${colorClass} ${isSelected ? 'ring-2 ring-indigo-500 ring-offset-2 scale-105' : ''} hover:scale-105 hover:shadow-md cursor-pointer`}
                title={`${md.label} ${selectedYear}: ${fmtMoney(md.revenue)}${isFuture ? ' (Proyectado)' : ''}`}
              >
                <span className="text-xs font-bold block">{md.label}</span>
                {md.revenue > 0 && (
                  <span className="text-[9px] opacity-90 block mt-0.5">
                    {md.revenue >= 1000000 ? `${(md.revenue / 1000000).toFixed(1)}M` : `${(md.revenue / 1000).toFixed(0)}K`}
                  </span>
                )}
                {selectedYear === todayYear && md.month === todayMonth && (
                  <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-indigo-600 rounded-full border-2 border-white" />
                )}
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-center gap-4 mt-3 text-xs">
          <span className="text-slate-500 font-medium">Viendo: <span className="capitalize">{monthName}</span></span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* Left Column: Detailed Breakdown List */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Summary Card for Selected Month */}
            <div className="bg-gradient-to-r from-indigo-600 to-indigo-800 rounded-2xl p-6 text-white shadow-lg flex justify-between items-center">
                <div>
                    <p className="text-indigo-200 text-sm font-medium uppercase tracking-wider mb-1">Total Proyectado ({monthName})</p>
                    <h3 className="text-4xl font-bold">{fmtMoney(totalMonthRevenue)}</h3>
                </div>
                <div className="text-right hidden sm:block">
                    <div className="text-indigo-200 text-xs mb-1">Composición</div>
                    <div className="flex items-center gap-4">
                        <div>
                            <span className="block text-xl font-bold">{fmtMoney(monthlyRecurring)}</span>
                            <span className="text-xs text-indigo-300">Fijo</span>
                        </div>
                        <div className="w-px h-8 bg-indigo-500/50"></div>
                        <div>
                            <span className="block text-xl font-bold">{fmtMoney(monthlyProjectsRevenue)}</span>
                            <span className="text-xs text-indigo-300">Variable</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Income List */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="bg-slate-50 px-6 py-3 border-b border-slate-200 flex justify-between items-center">
                    <h3 className="font-semibold text-slate-700">Detalle de Ingresos</h3>
                    <span className="text-xs text-slate-500">{activeClientsInMonth.length + projectsInMonth.length} movimientos</span>
                </div>
                
                <div className="divide-y divide-slate-100">
                    {/* Recurring Section */}
                    {activeClientsInMonth.map(client => (
                        <div key={`rec-${client.id}`} className="px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition group">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-emerald-100 text-emerald-600 rounded-lg group-hover:bg-emerald-200 transition">
                                    <Users size={18} />
                                </div>
                                <div>
                                    <p className="font-semibold text-slate-800">{client.company}</p>
                                    <p className="text-xs text-slate-500">Fee Mensual Recurrente</p>
                                </div>
                            </div>
                            <div className="text-right">
                                <p className="font-bold text-slate-700">{fmtMoney(client.calculatedFee)}</p>
                                <div className="flex items-center justify-end gap-1">
                                    {client.currency === 'UF' && <span className="text-[10px] text-slate-400 font-mono">({client.originalAmount} UF)</span>}
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium ${client.statusLabel.includes('Parcial') ? 'bg-amber-50 text-amber-700' : client.statusLabel.includes('Mes') ? 'bg-indigo-50 text-indigo-700' : 'bg-emerald-50 text-emerald-700'}`}>
                                        {client.statusLabel}
                                    </span>
                                </div>
                            </div>
                        </div>
                    ))}

                    {/* One-off Section */}
                    {projectsInMonth.map(project => {
                         const client = clients.find(c => c.id === project.clientId);
                         return (
                            <div key={`proj-${project.id}`} className="px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition group">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-amber-100 text-amber-600 rounded-lg group-hover:bg-amber-200 transition">
                                        <Briefcase size={18} />
                                    </div>
                                    <div>
                                        <p className="font-semibold text-slate-800">{project.name}</p>
                                        <p className="text-xs text-slate-500">Extra: {client?.company}</p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="font-bold text-slate-700">{fmtMoney(project.calculatedBudget)}</p>
                                    <div className="flex items-center justify-end gap-1">
                                        {project.currency === 'UF' && <span className="text-[10px] text-slate-400 font-mono">({project.originalAmount} UF)</span>}
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-700">
                                            Cobro: {new Date(project.dueDate).getDate()}
                                        </span>
                                    </div>
                                </div>
                            </div>
                         );
                    })}

                    {activeClientsInMonth.length === 0 && projectsInMonth.length === 0 && (
                        <div className="p-8 text-center text-slate-400">
                            No hay ingresos proyectados para este mes.
                        </div>
                    )}
                </div>
            </div>
          </div>

          {/* Right Column: Chart */}
          <div className="space-y-6">
               <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col h-full">
                   <h3 className="font-semibold text-slate-700 mb-6 flex items-center gap-2">
                       <TrendingUp size={18} className="text-indigo-600" /> Tendencia (Próximos 6 meses)
                   </h3>
                   <div className="flex-1 min-h-[300px]">
                       <ResponsiveContainer width="100%" height="100%">
                           <AreaChart data={chartData}>
                               <defs>
                                   <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                                       <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3}/>
                                       <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                                   </linearGradient>
                               </defs>
                               <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                               <XAxis dataKey="name" fontSize={11} axisLine={false} tickLine={false} />
                               <YAxis 
                                    fontSize={11} 
                                    axisLine={false} 
                                    tickLine={false} 
                                    tickFormatter={(val) => `$${(val/1000000).toFixed(1)}M`} 
                               />
                               <Tooltip 
                                    formatter={(value: number) => fmtMoney(value)}
                                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} 
                               />
                               <Area type="monotone" dataKey="Total" stroke="#4f46e5" fillOpacity={1} fill="url(#colorTotal)" strokeWidth={2} />
                           </AreaChart>
                       </ResponsiveContainer>
                   </div>
                   <div className="mt-4 text-xs text-slate-500 text-center">
                       Proyección basada en contratos activos y planificación mensual.
                   </div>
               </div>
          </div>

      </div>
    </div>
  );
};
