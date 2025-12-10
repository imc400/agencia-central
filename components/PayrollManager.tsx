import React, { useState, useEffect } from 'react';
import {
  Calendar, Plus, ChevronLeft, ChevronRight, Users, DollarSign,
  Check, Clock, Trash2, FileText, Building2, AlertCircle, Download,
  ChevronDown, ChevronUp, Edit2, X, Save
} from 'lucide-react';
import {
  getPayrollPeriods, getPayrollPeriod, createPayrollPeriod,
  updatePayrollStatus, deletePayrollPeriod, updatePayrollEntry,
  getUfValue, getUtmValue, getActiveEmployees
} from '../services/api';
import { PayrollPeriod, PayrollEntry, PayrollStatus, CHILE_LABOR_CONSTANTS } from '../types';

const STATUS_CONFIG: Record<PayrollStatus, { label: string; color: string; icon: React.ElementType }> = {
  DRAFT: { label: 'Borrador', color: 'bg-amber-100 text-amber-700', icon: Clock },
  CONFIRMED: { label: 'Confirmada', color: 'bg-blue-100 text-blue-700', icon: Check },
  PAID: { label: 'Pagada', color: 'bg-emerald-100 text-emerald-700', icon: DollarSign },
};

const fmtMoney = (amount: number) =>
  new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(amount);

const fmtMonth = (yearMonth: string) => {
  const [year, month] = yearMonth.split('-');
  const date = new Date(parseInt(year), parseInt(month) - 1);
  return date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
};

export const PayrollManager: React.FC = () => {
  const [periods, setPeriods] = useState<PayrollPeriod[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState<(PayrollPeriod & { entries: PayrollEntry[] }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [showNewPeriodModal, setShowNewPeriodModal] = useState(false);
  const [expandedEntry, setExpandedEntry] = useState<string | null>(null);
  const [editingEntry, setEditingEntry] = useState<string | null>(null);
  const [entryEdits, setEntryEdits] = useState<{ otherBonuses: number; otherDeductions: number; notes: string }>({
    otherBonuses: 0, otherDeductions: 0, notes: ''
  });

  // Form state for new period
  const [newPeriodForm, setNewPeriodForm] = useState({
    yearMonth: new Date().toISOString().slice(0, 7),
    ufValue: 0,
    utmValue: 0,
    immValue: CHILE_LABOR_CONSTANTS.IMM,
    notes: ''
  });
  const [activeEmployeeCount, setActiveEmployeeCount] = useState(0);
  const [creatingPeriod, setCreatingPeriod] = useState(false);

  useEffect(() => {
    loadPeriods();
  }, []);

  const loadPeriods = async () => {
    try {
      setLoading(true);
      const data = await getPayrollPeriods();
      setPeriods(data);
      if (data.length > 0 && !selectedPeriod) {
        await loadPeriodDetail(data[0].yearMonth);
      }
    } catch (error) {
      console.error('Error loading payroll periods:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadPeriodDetail = async (yearMonth: string) => {
    try {
      const data = await getPayrollPeriod(yearMonth);
      setSelectedPeriod(data);
    } catch (error) {
      console.error('Error loading period detail:', error);
    }
  };

  const handleOpenNewPeriodModal = async () => {
    try {
      const [uf, utm, employees] = await Promise.all([
        getUfValue(),
        getUtmValue(),
        getActiveEmployees()
      ]);
      setNewPeriodForm(prev => ({
        ...prev,
        ufValue: Math.round(uf * 100) / 100,
        utmValue: Math.round(utm),
        yearMonth: new Date().toISOString().slice(0, 7)
      }));
      setActiveEmployeeCount(employees.length);
      setShowNewPeriodModal(true);
    } catch (error) {
      console.error('Error fetching values:', error);
    }
  };

  const handleCreatePeriod = async () => {
    if (activeEmployeeCount === 0) {
      alert('No hay empleados activos para generar nómina');
      return;
    }
    try {
      setCreatingPeriod(true);
      const result = await createPayrollPeriod(newPeriodForm);
      setShowNewPeriodModal(false);
      await loadPeriods();
      await loadPeriodDetail(newPeriodForm.yearMonth);
    } catch (error: any) {
      alert(error.message || 'Error al crear período');
    } finally {
      setCreatingPeriod(false);
    }
  };

  const handleUpdateStatus = async (newStatus: PayrollStatus) => {
    if (!selectedPeriod) return;
    try {
      await updatePayrollStatus(selectedPeriod.id, newStatus);
      await loadPeriods();
      await loadPeriodDetail(selectedPeriod.yearMonth);
    } catch (error: any) {
      alert(error.message || 'Error al actualizar estado');
    }
  };

  const handleDeletePeriod = async () => {
    if (!selectedPeriod || selectedPeriod.status !== 'DRAFT') return;
    if (!confirm('¿Estás seguro de eliminar este período de nómina?')) return;
    try {
      await deletePayrollPeriod(selectedPeriod.id);
      setSelectedPeriod(null);
      await loadPeriods();
    } catch (error: any) {
      alert(error.message || 'Error al eliminar período');
    }
  };

  const handleStartEditEntry = (entry: PayrollEntry) => {
    setEditingEntry(entry.id);
    setEntryEdits({
      otherBonuses: entry.otherBonuses,
      otherDeductions: entry.otherDeductions,
      notes: entry.notes || ''
    });
  };

  const handleSaveEntry = async () => {
    if (!editingEntry || !selectedPeriod) return;
    try {
      await updatePayrollEntry(editingEntry, entryEdits);
      setEditingEntry(null);
      await loadPeriodDetail(selectedPeriod.yearMonth);
    } catch (error: any) {
      alert(error.message || 'Error al guardar cambios');
    }
  };

  if (loading && periods.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <FileText className="text-indigo-600" /> Nómina Mensual
          </h2>
          <p className="text-sm text-slate-500">Gestiona las liquidaciones de sueldo mes a mes</p>
        </div>
        <button
          onClick={handleOpenNewPeriodModal}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition font-medium"
        >
          <Plus size={18} /> Nuevo Período
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar - Lista de períodos */}
        <div className="lg:col-span-1 bg-white rounded-xl shadow-sm border border-slate-200 p-4">
          <h3 className="font-semibold text-slate-700 mb-4">Períodos</h3>
          {periods.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">
              No hay períodos de nómina creados
            </p>
          ) : (
            <div className="space-y-2">
              {periods.map(period => {
                const StatusIcon = STATUS_CONFIG[period.status as PayrollStatus].icon;
                const isSelected = selectedPeriod?.yearMonth === period.yearMonth;
                return (
                  <button
                    key={period.id}
                    onClick={() => loadPeriodDetail(period.yearMonth)}
                    className={`w-full p-3 rounded-lg text-left transition ${
                      isSelected
                        ? 'bg-indigo-50 border-2 border-indigo-300'
                        : 'bg-slate-50 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-medium text-slate-800 capitalize">
                          {fmtMonth(period.yearMonth)}
                        </p>
                        <p className="text-xs text-slate-500">
                          {period.employeeCount} empleados
                        </p>
                      </div>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${STATUS_CONFIG[period.status as PayrollStatus].color}`}>
                        <StatusIcon size={12} />
                        {STATUS_CONFIG[period.status as PayrollStatus].label}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-slate-700 mt-2">
                      {fmtMoney(period.totalEmployerCost)}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Main content - Detalle del período */}
        <div className="lg:col-span-3 space-y-6">
          {selectedPeriod ? (
            <>
              {/* Resumen del período */}
              <div className="bg-gradient-to-r from-indigo-600 to-indigo-800 rounded-2xl p-6 text-white">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <p className="text-indigo-200 text-sm font-medium uppercase tracking-wider">
                      Nómina {fmtMonth(selectedPeriod.yearMonth)}
                    </p>
                    <h3 className="text-3xl font-bold mt-1">{fmtMoney(selectedPeriod.totalEmployerCost)}</h3>
                    <p className="text-indigo-200 text-sm mt-1">Costo total empresa</p>
                  </div>
                  <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium ${
                    selectedPeriod.status === 'PAID' ? 'bg-emerald-500/20 text-emerald-100' :
                    selectedPeriod.status === 'CONFIRMED' ? 'bg-blue-500/20 text-blue-100' :
                    'bg-amber-500/20 text-amber-100'
                  }`}>
                    {STATUS_CONFIG[selectedPeriod.status as PayrollStatus].label}
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-indigo-500/30">
                  <div>
                    <p className="text-indigo-200 text-xs">Empleados</p>
                    <p className="text-xl font-bold">{selectedPeriod.employeeCount}</p>
                  </div>
                  <div>
                    <p className="text-indigo-200 text-xs">Líquidos Totales</p>
                    <p className="text-xl font-bold">{fmtMoney(selectedPeriod.totalNetSalaries)}</p>
                  </div>
                  <div>
                    <p className="text-indigo-200 text-xs">UF del período</p>
                    <p className="text-xl font-bold">{fmtMoney(selectedPeriod.ufValue)}</p>
                  </div>
                  <div>
                    <p className="text-indigo-200 text-xs">UTM del período</p>
                    <p className="text-xl font-bold">{fmtMoney(selectedPeriod.utmValue)}</p>
                  </div>
                </div>
              </div>

              {/* Acciones */}
              <div className="flex flex-wrap gap-2">
                {selectedPeriod.status === 'DRAFT' && (
                  <>
                    <button
                      onClick={() => handleUpdateStatus('CONFIRMED')}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                    >
                      <Check size={16} /> Confirmar Nómina
                    </button>
                    <button
                      onClick={handleDeletePeriod}
                      className="flex items-center gap-2 px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition"
                    >
                      <Trash2 size={16} /> Eliminar
                    </button>
                  </>
                )}
                {selectedPeriod.status === 'CONFIRMED' && (
                  <button
                    onClick={() => handleUpdateStatus('PAID')}
                    className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition"
                  >
                    <DollarSign size={16} /> Marcar como Pagada
                  </button>
                )}
              </div>

              {/* Lista de liquidaciones */}
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="bg-slate-50 px-6 py-3 border-b border-slate-200">
                  <h3 className="font-semibold text-slate-700">Liquidaciones del Período</h3>
                </div>
                <div className="divide-y divide-slate-100">
                  {selectedPeriod.entries.map(entry => {
                    const isExpanded = expandedEntry === entry.id;
                    const isEditing = editingEntry === entry.id;

                    return (
                      <div key={entry.id} className="hover:bg-slate-50 transition">
                        {/* Row principal */}
                        <div
                          className="px-6 py-4 flex items-center justify-between cursor-pointer"
                          onClick={() => setExpandedEntry(isExpanded ? null : entry.id)}
                        >
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-semibold">
                              {entry.employeeName.charAt(0)}
                            </div>
                            <div>
                              <p className="font-semibold text-slate-800">{entry.employeeName}</p>
                              <p className="text-xs text-slate-500">{entry.position} • {entry.employeeRut}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-6">
                            <div className="text-right">
                              <p className="text-sm text-slate-500">Líquido</p>
                              <p className="font-bold text-slate-800">{fmtMoney(entry.netSalary)}</p>
                            </div>
                            <div className="text-right hidden md:block">
                              <p className="text-sm text-slate-500">Costo Empresa</p>
                              <p className="font-bold text-indigo-600">{fmtMoney(entry.totalEmployerCost)}</p>
                            </div>
                            {isExpanded ? <ChevronUp size={20} className="text-slate-400" /> : <ChevronDown size={20} className="text-slate-400" />}
                          </div>
                        </div>

                        {/* Detalle expandido */}
                        {isExpanded && (
                          <div className="px-6 pb-4 bg-slate-50 border-t border-slate-100">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
                              {/* Haberes */}
                              <div>
                                <h4 className="font-semibold text-slate-700 mb-2 text-sm uppercase tracking-wider">Haberes</h4>
                                <div className="space-y-1 text-sm">
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">Sueldo Base</span>
                                    <span className="font-medium">{fmtMoney(entry.grossSalary)}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">Gratificación</span>
                                    <span className="font-medium">{fmtMoney(entry.gratification)}</span>
                                  </div>
                                  {entry.transportAllowance > 0 && (
                                    <div className="flex justify-between">
                                      <span className="text-slate-500">Movilización</span>
                                      <span className="font-medium">{fmtMoney(entry.transportAllowance)}</span>
                                    </div>
                                  )}
                                  {entry.lunchAllowance > 0 && (
                                    <div className="flex justify-between">
                                      <span className="text-slate-500">Colación</span>
                                      <span className="font-medium">{fmtMoney(entry.lunchAllowance)}</span>
                                    </div>
                                  )}
                                  {entry.teleworkAllowance > 0 && (
                                    <div className="flex justify-between">
                                      <span className="text-slate-500">Teletrabajo</span>
                                      <span className="font-medium">{fmtMoney(entry.teleworkAllowance)}</span>
                                    </div>
                                  )}
                                  {isEditing ? (
                                    <div className="flex justify-between items-center">
                                      <span className="text-slate-500">Otros Bonos</span>
                                      <input
                                        type="number"
                                        value={entryEdits.otherBonuses}
                                        onChange={e => setEntryEdits(prev => ({ ...prev, otherBonuses: Number(e.target.value) }))}
                                        className="w-24 px-2 py-1 border rounded text-right text-sm"
                                      />
                                    </div>
                                  ) : entry.otherBonuses > 0 && (
                                    <div className="flex justify-between">
                                      <span className="text-slate-500">Otros Bonos</span>
                                      <span className="font-medium">{fmtMoney(entry.otherBonuses)}</span>
                                    </div>
                                  )}
                                  <div className="flex justify-between pt-2 border-t border-slate-200 font-semibold">
                                    <span>Total Haberes</span>
                                    <span>{fmtMoney(entry.totalHaberes)}</span>
                                  </div>
                                </div>
                              </div>

                              {/* Descuentos */}
                              <div>
                                <h4 className="font-semibold text-slate-700 mb-2 text-sm uppercase tracking-wider">Descuentos</h4>
                                <div className="space-y-1 text-sm">
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">{entry.afpType}</span>
                                    <span className="font-medium text-red-600">-{fmtMoney(entry.afpAmount)}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">Salud ({entry.healthType})</span>
                                    <span className="font-medium text-red-600">-{fmtMoney(entry.healthAmount)}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">AFC</span>
                                    <span className="font-medium text-red-600">-{fmtMoney(entry.afcWorkerAmount)}</span>
                                  </div>
                                  {entry.incomeTax > 0 && (
                                    <div className="flex justify-between">
                                      <span className="text-slate-500">Impuesto Único</span>
                                      <span className="font-medium text-red-600">-{fmtMoney(entry.incomeTax)}</span>
                                    </div>
                                  )}
                                  {isEditing ? (
                                    <div className="flex justify-between items-center">
                                      <span className="text-slate-500">Otros Descuentos</span>
                                      <input
                                        type="number"
                                        value={entryEdits.otherDeductions}
                                        onChange={e => setEntryEdits(prev => ({ ...prev, otherDeductions: Number(e.target.value) }))}
                                        className="w-24 px-2 py-1 border rounded text-right text-sm"
                                      />
                                    </div>
                                  ) : entry.otherDeductions > 0 && (
                                    <div className="flex justify-between">
                                      <span className="text-slate-500">Otros Descuentos</span>
                                      <span className="font-medium text-red-600">-{fmtMoney(entry.otherDeductions)}</span>
                                    </div>
                                  )}
                                  <div className="flex justify-between pt-2 border-t border-slate-200 font-semibold">
                                    <span>Total Descuentos</span>
                                    <span className="text-red-600">-{fmtMoney(entry.totalDescuentos)}</span>
                                  </div>
                                </div>
                              </div>

                              {/* Costo Empleador */}
                              <div>
                                <h4 className="font-semibold text-slate-700 mb-2 text-sm uppercase tracking-wider">Costo Empleador</h4>
                                <div className="space-y-1 text-sm">
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">AFC Empleador</span>
                                    <span className="font-medium">{fmtMoney(entry.afcEmployerAmount)}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">SIS</span>
                                    <span className="font-medium">{fmtMoney(entry.sisAmount)}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">Mutual</span>
                                    <span className="font-medium">{fmtMoney(entry.mutualAmount)}</span>
                                  </div>
                                  <div className="flex justify-between pt-2 border-t border-slate-200 font-semibold text-indigo-600">
                                    <span>Costo Total</span>
                                    <span>{fmtMoney(entry.totalEmployerCost)}</span>
                                  </div>
                                </div>

                                {/* Acciones de edición */}
                                {selectedPeriod.status === 'DRAFT' && (
                                  <div className="mt-4 pt-4 border-t border-slate-200">
                                    {isEditing ? (
                                      <div className="flex gap-2">
                                        <button
                                          onClick={handleSaveEntry}
                                          className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 text-white rounded text-sm hover:bg-emerald-700"
                                        >
                                          <Save size={14} /> Guardar
                                        </button>
                                        <button
                                          onClick={() => setEditingEntry(null)}
                                          className="flex items-center gap-1 px-3 py-1.5 bg-slate-200 text-slate-700 rounded text-sm hover:bg-slate-300"
                                        >
                                          <X size={14} /> Cancelar
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        onClick={(e) => { e.stopPropagation(); handleStartEditEntry(entry); }}
                                        className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-700 rounded text-sm hover:bg-slate-200"
                                      >
                                        <Edit2 size={14} /> Ajustar Liquidación
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
              <FileText size={48} className="mx-auto text-slate-300 mb-4" />
              <h3 className="text-lg font-medium text-slate-600 mb-2">No hay período seleccionado</h3>
              <p className="text-slate-400 mb-4">Selecciona un período existente o crea uno nuevo</p>
              <button
                onClick={handleOpenNewPeriodModal}
                className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition"
              >
                <Plus size={18} /> Crear Primer Período
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Modal - Nuevo Período */}
      {showNewPeriodModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-slate-800 mb-4">Nuevo Período de Nómina</h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Mes</label>
                <input
                  type="month"
                  value={newPeriodForm.yearMonth}
                  onChange={e => setNewPeriodForm(prev => ({ ...prev, yearMonth: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Valor UF</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newPeriodForm.ufValue}
                    onChange={e => setNewPeriodForm(prev => ({ ...prev, ufValue: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Valor UTM</label>
                  <input
                    type="number"
                    value={newPeriodForm.utmValue}
                    onChange={e => setNewPeriodForm(prev => ({ ...prev, utmValue: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Ingreso Mínimo (IMM)</label>
                <input
                  type="number"
                  value={newPeriodForm.immValue}
                  onChange={e => setNewPeriodForm(prev => ({ ...prev, immValue: Number(e.target.value) }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Notas (opcional)</label>
                <textarea
                  value={newPeriodForm.notes}
                  onChange={e => setNewPeriodForm(prev => ({ ...prev, notes: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  rows={2}
                />
              </div>

              <div className="bg-indigo-50 rounded-lg p-4">
                <div className="flex items-center gap-2 text-indigo-700">
                  <Users size={18} />
                  <span className="font-medium">{activeEmployeeCount} empleados activos</span>
                </div>
                <p className="text-sm text-indigo-600 mt-1">
                  Se generarán {activeEmployeeCount} liquidaciones automáticamente
                </p>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowNewPeriodModal(false)}
                className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition"
              >
                Cancelar
              </button>
              <button
                onClick={handleCreatePeriod}
                disabled={creatingPeriod || activeEmployeeCount === 0}
                className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {creatingPeriod ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                    Generando...
                  </>
                ) : (
                  <>
                    <Plus size={18} /> Generar Nómina
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
