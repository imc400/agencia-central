import React, { useState, useMemo } from 'react';
import {
  Employee,
  AFPType,
  HealthType,
  ContractType,
  AFP_RATES,
  CHILE_LABOR_CONSTANTS,
} from '../types';
import { calculateEmployeeSalary, formatRut, validateRut, formatCLP } from '../services/salaryCalculator';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  User,
  Building2,
  Phone,
  Mail,
  X,
  Calculator,
  DollarSign,
  Briefcase,
  UserCheck,
  UserX,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  FileText,
} from 'lucide-react';

interface EmployeeListProps {
  employees: Employee[];
  ufValue: number;
  onAddEmployee: (employee: Employee) => void;
  onUpdateEmployee: (employee: Employee) => void;
  onDeleteEmployee: (id: string) => void;
}

const generateId = () => `emp_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

// Tasa de retención honorarios 2025: 13.75%
const HONORARIOS_RETENCION_2025 = 0.1375;

const DEFAULT_EMPLOYEE: Omit<Employee, 'id'> = {
  rut: '',
  name: '',
  email: '',
  phone: '',
  position: '',
  department: '',
  hireDate: new Date().toISOString().split('T')[0],
  isActive: true,
  contractType: 'EMPLEADO',
  agreedNetSalary: 0, // Líquido pactado - campo principal
  grossSalary: 0, // Se calcula automáticamente
  honorariosBruto: 0, // Monto bruto de la boleta (solo HONORARIOS)
  retencionHonorarios: 0, // Retención 13.75% (solo HONORARIOS)
  afpType: 'HABITAT',
  afpRate: AFP_RATES.HABITAT.total,
  healthType: 'FONASA',
  healthRate: CHILE_LABOR_CONSTANTS.HEALTH_RATE,
  afcWorkerRate: CHILE_LABOR_CONSTANTS.AFC_WORKER_RATE,
  afcEmployerRate: CHILE_LABOR_CONSTANTS.AFC_EMPLOYER_RATE,
  mutualRate: CHILE_LABOR_CONSTANTS.MUTUAL_RATE,
  hasGratification: true,
  colpiAllowance: 0, // Colación
  movilizacionAllowance: 0, // Movilización
  teleworkAllowance: 0,
};

export const EmployeeList: React.FC<EmployeeListProps> = ({
  employees,
  ufValue,
  onAddEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [formData, setFormData] = useState<Omit<Employee, 'id'>>(DEFAULT_EMPLOYEE);
  const [expandedEmployee, setExpandedEmployee] = useState<string | null>(null);
  const [rutError, setRutError] = useState('');

  // Payroll summary
  const payrollSummary = useMemo(() => {
    const activeEmployees = employees.filter((e) => e.isActive);
    const empleados = activeEmployees.filter((e) => e.contractType !== 'HONORARIOS');
    const honorarios = activeEmployees.filter((e) => e.contractType === 'HONORARIOS');

    let totalNetSalaries = 0;
    let totalEmployerCost = 0;
    let totalHonorariosBruto = 0;

    empleados.forEach((emp) => {
      const calc = calculateEmployeeSalary(emp, ufValue);
      totalNetSalaries += calc.netSalary;
      totalEmployerCost += calc.totalEmployerCost;
    });

    honorarios.forEach((emp) => {
      totalHonorariosBruto += emp.honorariosBruto || 0;
    });

    return {
      employeeCount: empleados.length,
      contractorCount: honorarios.length,
      totalNetSalaries,
      totalEmployerCost,
      totalHonorariosBruto,
      totalCostGeneral: totalEmployerCost + totalHonorariosBruto,
    };
  }, [employees, ufValue]);

  const filteredEmployees = useMemo(() => {
    return employees
      .filter((emp) => (showInactive ? true : emp.isActive))
      .filter(
        (emp) =>
          emp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          emp.position.toLowerCase().includes(searchTerm.toLowerCase()) ||
          emp.rut.includes(searchTerm)
      );
  }, [employees, searchTerm, showInactive]);

  const handleOpenModal = (employee?: Employee) => {
    if (employee) {
      setEditingEmployee(employee);
      setFormData({ ...employee });
    } else {
      setEditingEmployee(null);
      setFormData(DEFAULT_EMPLOYEE);
    }
    setRutError('');
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingEmployee(null);
    setFormData(DEFAULT_EMPLOYEE);
    setRutError('');
  };

  const handleAFPChange = (afpType: AFPType) => {
    setFormData((prev) => ({
      ...prev,
      afpType,
      afpRate: AFP_RATES[afpType].total,
    }));
  };

  const handleHealthTypeChange = (healthType: HealthType) => {
    setFormData((prev) => ({
      ...prev,
      healthType,
      isapreName: healthType === 'FONASA' ? '' : prev.isapreName,
      isapreUf: healthType === 'FONASA' ? 0 : prev.isapreUf,
    }));
  };

  const handleRutChange = (rut: string) => {
    const formatted = formatRut(rut);
    setFormData((prev) => ({ ...prev, rut: formatted }));

    if (formatted.length > 3) {
      if (!validateRut(formatted)) {
        setRutError('RUT inválido');
      } else {
        setRutError('');
      }
    } else {
      setRutError('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateRut(formData.rut)) {
      setRutError('RUT inválido');
      return;
    }

    if (editingEmployee) {
      onUpdateEmployee({ ...editingEmployee, ...formData });
    } else {
      onAddEmployee({ ...formData, id: generateId() } as Employee);
    }
    handleCloseModal();
  };

  const handleDelete = (id: string) => {
    if (window.confirm('¿Estás seguro de eliminar este empleado?')) {
      onDeleteEmployee(id);
    }
  };

  const toggleEmployeeExpanded = (id: string) => {
    setExpandedEmployee(expandedEmployee === id ? null : id);
  };

  const getEmployeeSalary = (employee: Employee) => {
    return calculateEmployeeSalary(employee, ufValue);
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header with Summary */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Empleados y Colaboradores</h1>
          <p className="text-slate-500">Gestión de nómina, honorarios y cálculos Previred</p>
        </div>

        {/* Payroll Summary Cards */}
        <div className="flex flex-wrap gap-3">
          <div className="bg-white rounded-lg border border-slate-200 p-3 min-w-[140px]">
            <div className="flex items-center gap-2 text-slate-500 text-xs">
              <UserCheck size={14} />
              <span>Empleados</span>
            </div>
            <p className="text-xl font-bold text-slate-800 mt-1">
              {payrollSummary.employeeCount}
            </p>
          </div>
          {payrollSummary.contractorCount > 0 && (
            <div className="bg-white rounded-lg border border-amber-200 p-3 min-w-[140px]">
              <div className="flex items-center gap-2 text-amber-600 text-xs">
                <FileText size={14} />
                <span>Honorarios</span>
              </div>
              <p className="text-xl font-bold text-amber-600 mt-1">
                {payrollSummary.contractorCount}
              </p>
            </div>
          )}
          <div className="bg-white rounded-lg border border-slate-200 p-3 min-w-[160px]">
            <div className="flex items-center gap-2 text-slate-500 text-xs">
              <DollarSign size={14} />
              <span>Nómina Líquida</span>
            </div>
            <p className="text-xl font-bold text-emerald-600 mt-1">
              {formatCLP(payrollSummary.totalNetSalaries)}
            </p>
          </div>
          {payrollSummary.totalHonorariosBruto > 0 && (
            <div className="bg-white rounded-lg border border-amber-200 p-3 min-w-[160px]">
              <div className="flex items-center gap-2 text-amber-600 text-xs">
                <FileText size={14} />
                <span>Total Honorarios</span>
              </div>
              <p className="text-xl font-bold text-amber-600 mt-1">
                {formatCLP(payrollSummary.totalHonorariosBruto)}
              </p>
            </div>
          )}
          <div className="bg-white rounded-lg border border-indigo-200 p-3 min-w-[180px]">
            <div className="flex items-center gap-2 text-indigo-600 text-xs">
              <Building2 size={14} />
              <span>Costo Total Empresa</span>
            </div>
            <p className="text-xl font-bold text-indigo-600 mt-1">
              {formatCLP(payrollSummary.totalCostGeneral)}
            </p>
          </div>
        </div>
      </div>

      {/* Search and Actions */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={20} />
          <input
            type="text"
            placeholder="Buscar por nombre, cargo o RUT..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          Mostrar inactivos
        </label>
        <button
          onClick={() => handleOpenModal()}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition"
        >
          <Plus size={20} />
          Agregar Persona
        </button>
      </div>

      {/* Employee List */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                Persona
              </th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                Cargo
              </th>
              <th className="text-center py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                Tipo
              </th>
              <th className="text-right py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                Monto
              </th>
              <th className="text-right py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                Costo Empresa
              </th>
              <th className="text-center py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                Estado
              </th>
              <th className="text-center py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredEmployees.map((employee) => {
              const isHonorarios = employee.contractType === 'HONORARIOS';
              const salary = isHonorarios ? null : getEmployeeSalary(employee);
              const isExpanded = expandedEmployee === employee.id;

              return (
                <React.Fragment key={employee.id}>
                  <tr
                    className={`border-b border-slate-100 hover:bg-slate-50 cursor-pointer ${
                      !employee.isActive ? 'opacity-60' : ''
                    }`}
                    onClick={() => toggleEmployeeExpanded(employee.id)}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          isHonorarios ? 'bg-amber-100' : 'bg-indigo-100'
                        }`}>
                          {isHonorarios ? (
                            <FileText size={20} className="text-amber-600" />
                          ) : (
                            <User size={20} className="text-indigo-600" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-slate-800">{employee.name}</p>
                          <p className="text-sm text-slate-500">{formatRut(employee.rut)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-slate-700">{employee.position}</p>
                      {employee.department && (
                        <p className="text-sm text-slate-500">{employee.department}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                          isHonorarios
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {isHonorarios ? (
                          <>
                            <FileText size={12} /> Honorarios
                          </>
                        ) : (
                          <>
                            <User size={12} /> Empleado
                          </>
                        )}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {isHonorarios ? (
                        <div>
                          <p className="font-bold text-amber-600">{formatCLP(employee.honorariosBruto || 0)}</p>
                          <p className="text-xs text-slate-500">Bruto boleta</p>
                        </div>
                      ) : (
                        <div>
                          <p className="font-bold text-emerald-600">{formatCLP(employee.agreedNetSalary || 0)}</p>
                          <p className="text-xs text-slate-500">Líquido pactado</p>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-indigo-600">
                      {isHonorarios
                        ? formatCLP(employee.honorariosBruto || 0)
                        : formatCLP(salary?.totalEmployerCost || 0)
                      }
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                          employee.isActive
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {employee.isActive ? (
                          <>
                            <UserCheck size={12} /> Activo
                          </>
                        ) : (
                          <>
                            <UserX size={12} /> Inactivo
                          </>
                        )}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenModal(employee);
                          }}
                          className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition"
                          title="Editar"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(employee.id);
                          }}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition"
                          title="Eliminar"
                        >
                          <Trash2 size={16} />
                        </button>
                        <button className="p-2 text-slate-400">
                          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                  {/* Expanded Detail Row */}
                  {isExpanded && (
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <td colSpan={7} className="p-4">
                        {isHonorarios ? (
                          /* Detalle para Honorarios */
                          <div className="grid grid-cols-2 gap-6">
                            <div className="bg-white rounded-lg p-4 border border-amber-200">
                              <h4 className="font-semibold text-slate-700 mb-3 flex items-center gap-2">
                                <FileText size={16} className="text-amber-600" />
                                Detalle Boleta de Honorarios
                              </h4>
                              <div className="space-y-2 text-sm">
                                <div className="flex justify-between bg-amber-50 p-2 rounded">
                                  <span className="text-amber-700 font-medium">Monto Bruto Boleta</span>
                                  <span className="font-bold text-amber-700">{formatCLP(employee.honorariosBruto || 0)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Retención (13.75%)</span>
                                  <span className="font-medium text-red-600">
                                    -{formatCLP((employee.honorariosBruto || 0) * HONORARIOS_RETENCION_2025)}
                                  </span>
                                </div>
                                <div className="flex justify-between pt-2 border-t border-slate-200 font-semibold">
                                  <span className="text-slate-700">Líquido a Recibir</span>
                                  <span className="text-emerald-600">
                                    {formatCLP((employee.honorariosBruto || 0) * (1 - HONORARIOS_RETENCION_2025))}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <div className="bg-white rounded-lg p-4 border border-slate-200">
                              <h4 className="font-semibold text-slate-700 mb-3 flex items-center gap-2">
                                <Building2 size={16} className="text-indigo-600" />
                                Costo para la Empresa
                              </h4>
                              <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Monto Bruto Boleta</span>
                                  <span className="font-medium">{formatCLP(employee.honorariosBruto || 0)}</span>
                                </div>
                                <div className="flex justify-between pt-2 border-t border-slate-200 font-semibold">
                                  <span className="text-slate-700">Costo Total Empresa</span>
                                  <span className="text-indigo-600">{formatCLP(employee.honorariosBruto || 0)}</span>
                                </div>
                                <p className="text-xs text-slate-400 mt-2">
                                  El costo empresa corresponde al monto bruto de la boleta.
                                  La retención la realiza el SII al colaborador.
                                </p>
                              </div>
                            </div>
                          </div>
                        ) : (
                          /* Detalle para Empleados */
                          <div className="grid grid-cols-3 gap-6">
                            {/* Información del Acuerdo */}
                            <div className="bg-white rounded-lg p-4 border border-slate-200">
                              <h4 className="font-semibold text-slate-700 mb-3 flex items-center gap-2">
                                <DollarSign size={16} className="text-emerald-600" />
                                Acuerdo Salarial
                              </h4>
                              <div className="space-y-2 text-sm">
                                <div className="flex justify-between bg-emerald-50 p-2 rounded">
                                  <span className="text-emerald-700 font-medium">Líquido Pactado</span>
                                  <span className="font-bold text-emerald-700">{formatCLP(employee.agreedNetSalary || 0)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Sueldo Bruto (calculado)</span>
                                  <span className="font-medium">{formatCLP(salary?.grossSalary || 0)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Gratificación</span>
                                  <span className="font-medium">{formatCLP(salary?.gratification || 0)}</span>
                                </div>
                                {(employee.colpiAllowance || 0) > 0 && (
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">Colación</span>
                                    <span className="font-medium">{formatCLP(employee.colpiAllowance || 0)}</span>
                                  </div>
                                )}
                                {(employee.movilizacionAllowance || 0) > 0 && (
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">Movilización</span>
                                    <span className="font-medium">{formatCLP(employee.movilizacionAllowance || 0)}</span>
                                  </div>
                                )}
                                {(employee.teleworkAllowance || 0) > 0 && (
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">Teletrabajo</span>
                                    <span className="font-medium">{formatCLP(employee.teleworkAllowance || 0)}</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Descuentos */}
                            <div className="bg-white rounded-lg p-4 border border-slate-200">
                              <h4 className="font-semibold text-slate-700 mb-3 flex items-center gap-2">
                                <Calculator size={16} className="text-red-500" />
                                Descuentos Legales
                              </h4>
                              <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                  <span className="text-slate-500">
                                    AFP {employee.afpType && AFP_RATES[employee.afpType] ? AFP_RATES[employee.afpType].name.replace('AFP ', '') : 'N/A'} ({employee.afpRate || 0}%)
                                  </span>
                                  <span className="font-medium text-red-600">-{formatCLP(salary?.afpAmount || 0)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">
                                    Salud {employee.healthType} {employee.healthType === 'ISAPRE' && employee.isapreUf ? `(${employee.isapreUf} UF)` : '(7%)'}
                                  </span>
                                  <span className="font-medium text-red-600">-{formatCLP(salary?.healthAmount || 0)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">AFC (0.6%)</span>
                                  <span className="font-medium text-red-600">-{formatCLP(salary?.afcWorkerAmount || 0)}</span>
                                </div>
                                {(salary?.incomeTax || 0) > 0 && (
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">Impuesto Único</span>
                                    <span className="font-medium text-red-600">-{formatCLP(salary?.incomeTax || 0)}</span>
                                  </div>
                                )}
                                <div className="flex justify-between pt-2 border-t border-slate-200 font-semibold">
                                  <span className="text-slate-700">Total Descuentos</span>
                                  <span className="text-red-600">-{formatCLP(salary?.totalDescuentos || 0)}</span>
                                </div>
                              </div>
                            </div>

                            {/* Costos Empleador */}
                            <div className="bg-white rounded-lg p-4 border border-slate-200">
                              <h4 className="font-semibold text-slate-700 mb-3 flex items-center gap-2">
                                <Building2 size={16} className="text-indigo-600" />
                                Costos Empleador
                              </h4>
                              <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                  <span className="text-slate-500">AFC Empleador (2.4%)</span>
                                  <span className="font-medium">{formatCLP(salary?.afcEmployerAmount || 0)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">SIS (1.41%)</span>
                                  <span className="font-medium">{formatCLP(salary?.sisAmount || 0)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Mutual ({((employee.mutualRate || 0) * 100).toFixed(2)}%)</span>
                                  <span className="font-medium">{formatCLP(salary?.mutualAmount || 0)}</span>
                                </div>
                                <div className="flex justify-between pt-2 border-t border-slate-200 font-semibold">
                                  <span className="text-slate-700">Costo Total Empresa</span>
                                  <span className="text-indigo-600">{formatCLP(salary?.totalEmployerCost || 0)}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Additional Info */}
                        <div className="mt-4 flex gap-6 text-sm text-slate-500">
                          {employee.email && (
                            <div className="flex items-center gap-2">
                              <Mail size={14} />
                              {employee.email}
                            </div>
                          )}
                          {employee.phone && (
                            <div className="flex items-center gap-2">
                              <Phone size={14} />
                              {employee.phone}
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            <Briefcase size={14} />
                            Fecha ingreso: {new Date(employee.hireDate).toLocaleDateString('es-CL')}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>

        {filteredEmployees.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <User size={48} className="mx-auto mb-4 opacity-50" />
            <p>No se encontraron empleados</p>
          </div>
        )}
      </div>

      {/* Employee Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 p-4 flex justify-between items-center">
              <h2 className="text-xl font-bold text-slate-800">
                {editingEmployee
                  ? (formData.contractType === 'HONORARIOS' ? 'Editar Colaborador' : 'Editar Empleado')
                  : (formData.contractType === 'HONORARIOS' ? 'Nuevo Colaborador (Honorarios)' : 'Nuevo Empleado')
                }
              </h2>
              <button
                onClick={handleCloseModal}
                className="p-2 hover:bg-slate-100 rounded-lg transition"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6">
              {/* Contract Type Selector */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Tipo de Contrato *
                </label>
                <div className="flex gap-4">
                  <label
                    className={`flex-1 flex items-center gap-3 p-4 rounded-lg border-2 cursor-pointer transition ${
                      formData.contractType === 'EMPLEADO'
                        ? 'border-indigo-500 bg-indigo-50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="contractType"
                      checked={formData.contractType === 'EMPLEADO'}
                      onChange={() => setFormData({ ...formData, contractType: 'EMPLEADO' })}
                      className="sr-only"
                    />
                    <User size={24} className={formData.contractType === 'EMPLEADO' ? 'text-indigo-600' : 'text-slate-400'} />
                    <div>
                      <p className={`font-medium ${formData.contractType === 'EMPLEADO' ? 'text-indigo-700' : 'text-slate-700'}`}>
                        Empleado
                      </p>
                      <p className="text-xs text-slate-500">Contrato laboral con previsión</p>
                    </div>
                  </label>
                  <label
                    className={`flex-1 flex items-center gap-3 p-4 rounded-lg border-2 cursor-pointer transition ${
                      formData.contractType === 'HONORARIOS'
                        ? 'border-amber-500 bg-amber-50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="contractType"
                      checked={formData.contractType === 'HONORARIOS'}
                      onChange={() => setFormData({ ...formData, contractType: 'HONORARIOS' })}
                      className="sr-only"
                    />
                    <FileText size={24} className={formData.contractType === 'HONORARIOS' ? 'text-amber-600' : 'text-slate-400'} />
                    <div>
                      <p className={`font-medium ${formData.contractType === 'HONORARIOS' ? 'text-amber-700' : 'text-slate-700'}`}>
                        Honorarios
                      </p>
                      <p className="text-xs text-slate-500">Boleta de honorarios (13.75% retención)</p>
                    </div>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6">
                {/* Left Column - Employee Data */}
                <div className="space-y-6">
                  <h3 className="font-semibold text-slate-700 border-b pb-2">
                    Información Personal
                  </h3>

                  {/* RUT */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      RUT *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={formData.rut}
                        onChange={(e) => handleRutChange(e.target.value)}
                        placeholder="12.345.678-9"
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 ${
                          rutError ? 'border-red-300' : 'border-slate-300'
                        }`}
                        required
                      />
                      {rutError && (
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 text-red-500">
                          <AlertCircle size={16} />
                        </div>
                      )}
                    </div>
                    {rutError && (
                      <p className="text-red-500 text-xs mt-1">{rutError}</p>
                    )}
                  </div>

                  {/* Name */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Nombre Completo *
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                      required
                    />
                  </div>

                  {/* Position & Department */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Cargo *
                      </label>
                      <input
                        type="text"
                        value={formData.position}
                        onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                        placeholder="Ej: Diseñador Senior"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Departamento
                      </label>
                      <input
                        type="text"
                        value={formData.department || ''}
                        onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                        placeholder="Ej: Diseño"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  {/* Contact Info */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        value={formData.email || ''}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Teléfono
                      </label>
                      <input
                        type="tel"
                        value={formData.phone || ''}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  {/* Hire Date & Status */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Fecha de Ingreso *
                      </label>
                      <input
                        type="date"
                        value={formData.hireDate}
                        onChange={(e) => setFormData({ ...formData, hireDate: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                        required
                      />
                    </div>
                    <div className="flex items-end">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.isActive}
                          onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-sm font-medium text-slate-700">Empleado Activo</span>
                      </label>
                    </div>
                  </div>

                  {/* Salary Section */}
                  <h3 className="font-semibold text-slate-700 border-b pb-2 pt-4">
                    {formData.contractType === 'HONORARIOS' ? 'Boleta de Honorarios' : 'Remuneración'}
                  </h3>

                  {formData.contractType === 'HONORARIOS' ? (
                    /* Campos para Honorarios */
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                      <label className="block text-sm font-medium text-amber-800 mb-1">
                        Monto Bruto de la Boleta (CLP) *
                      </label>
                      <p className="text-xs text-amber-600 mb-2">
                        El monto total de la boleta antes de la retención
                      </p>
                      <input
                        type="number"
                        value={formData.honorariosBruto || ''}
                        onChange={(e) =>
                          setFormData({ ...formData, honorariosBruto: Number(e.target.value) })
                        }
                        placeholder="1.000.000"
                        className="w-full px-3 py-2 border border-amber-300 rounded-lg focus:ring-2 focus:ring-amber-500 text-lg font-semibold"
                        required
                      />
                      {(formData.honorariosBruto || 0) > 0 && (
                        <div className="mt-3 pt-3 border-t border-amber-200 space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className="text-amber-700">Retención (13.75%)</span>
                            <span className="font-medium text-red-600">
                              -{formatCLP((formData.honorariosBruto || 0) * HONORARIOS_RETENCION_2025)}
                            </span>
                          </div>
                          <div className="flex justify-between text-sm font-semibold">
                            <span className="text-amber-700">Líquido a Recibir</span>
                            <span className="text-emerald-600">
                              {formatCLP((formData.honorariosBruto || 0) * (1 - HONORARIOS_RETENCION_2025))}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Campos para Empleados */
                    <>
                      {/* Agreed Net Salary - Campo principal */}
                      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                        <label className="block text-sm font-medium text-emerald-800 mb-1">
                          Sueldo Líquido Pactado (CLP) *
                        </label>
                        <p className="text-xs text-emerald-600 mb-2">
                          El monto que el empleado recibe en su cuenta cada mes
                        </p>
                        <input
                          type="number"
                          value={formData.agreedNetSalary || ''}
                          onChange={(e) =>
                            setFormData({ ...formData, agreedNetSalary: Number(e.target.value) })
                          }
                          placeholder="1.500.000"
                          className="w-full px-3 py-2 border border-emerald-300 rounded-lg focus:ring-2 focus:ring-emerald-500 text-lg font-semibold"
                          required
                        />
                      </div>

                      {/* AFP */}
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">AFP *</label>
                        <select
                          value={formData.afpType}
                          onChange={(e) => handleAFPChange(e.target.value as AFPType)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                        >
                          {Object.entries(AFP_RATES).map(([key, value]) => (
                            <option key={key} value={key}>
                              {value.name} ({value.total}%)
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Health */}
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          Sistema de Salud *
                        </label>
                        <div className="flex gap-4 mb-3">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="healthType"
                              checked={formData.healthType === 'FONASA'}
                              onChange={() => handleHealthTypeChange('FONASA')}
                              className="text-indigo-600 focus:ring-indigo-500"
                            />
                            <span className="text-sm">FONASA (7%)</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="healthType"
                              checked={formData.healthType === 'ISAPRE'}
                              onChange={() => handleHealthTypeChange('ISAPRE')}
                              className="text-indigo-600 focus:ring-indigo-500"
                            />
                            <span className="text-sm">ISAPRE</span>
                          </label>
                        </div>
                        {formData.healthType === 'ISAPRE' && (
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs text-slate-500 mb-1">
                                Nombre ISAPRE
                              </label>
                              <input
                                type="text"
                                value={formData.isapreName || ''}
                                onChange={(e) =>
                                  setFormData({ ...formData, isapreName: e.target.value })
                                }
                                placeholder="Ej: Colmena"
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm"
                              />
                            </div>
                            <div>
                              <label className="block text-xs text-slate-500 mb-1">
                                Costo Plan (UF)
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                value={formData.isapreUf || ''}
                                onChange={(e) =>
                                  setFormData({ ...formData, isapreUf: Number(e.target.value) })
                                }
                                placeholder="3.5"
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm"
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Allowances */}
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="flex items-center gap-2 cursor-pointer mb-2">
                            <input
                              type="checkbox"
                              checked={formData.hasGratification}
                              onChange={(e) =>
                                setFormData({ ...formData, hasGratification: e.target.checked })
                              }
                              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <span className="text-sm font-medium text-slate-700">Gratificación Legal</span>
                          </label>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs text-slate-500 mb-1">Colación (no imponible)</label>
                          <input
                            type="number"
                            value={formData.colpiAllowance || ''}
                            onChange={(e) =>
                              setFormData({ ...formData, colpiAllowance: Number(e.target.value) })
                            }
                            placeholder="0"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-500 mb-1">Movilización (no imponible)</label>
                          <input
                            type="number"
                            value={formData.movilizacionAllowance || ''}
                            onChange={(e) =>
                              setFormData({ ...formData, movilizacionAllowance: Number(e.target.value) })
                            }
                            placeholder="0"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-500 mb-1">Teletrabajo (no imponible)</label>
                          <input
                            type="number"
                            value={formData.teleworkAllowance || ''}
                            onChange={(e) =>
                              setFormData({ ...formData, teleworkAllowance: Number(e.target.value) })
                            }
                            placeholder="0"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Right Column - Salary Preview */}
                <div className="bg-slate-50 rounded-xl p-6 h-fit sticky top-4">
                  <h3 className="font-semibold text-slate-700 mb-4 flex items-center gap-2">
                    {formData.contractType === 'HONORARIOS' ? (
                      <FileText size={18} className="text-amber-600" />
                    ) : (
                      <Calculator size={18} className="text-indigo-600" />
                    )}
                    {formData.contractType === 'HONORARIOS' ? 'Resumen Boleta' : 'Resumen de Cálculos'}
                  </h3>

                  {formData.contractType === 'HONORARIOS' ? (
                    /* Preview para Honorarios */
                    (formData.honorariosBruto || 0) > 0 ? (
                      <div className="space-y-6">
                        <div className="bg-amber-50 rounded-lg p-4 border border-amber-200">
                          <div className="flex justify-between items-center">
                            <span className="font-semibold text-slate-700">Monto Bruto</span>
                            <span className="text-2xl font-bold text-amber-600">
                              {formatCLP(formData.honorariosBruto || 0)}
                            </span>
                          </div>
                          <p className="text-xs text-amber-600 mt-1">
                            Monto total de la boleta
                          </p>
                        </div>

                        <div>
                          <h4 className="text-sm font-medium text-slate-600 mb-2">Desglose</h4>
                          <div className="bg-white rounded-lg p-3 space-y-2 text-sm border border-slate-200">
                            <div className="flex justify-between">
                              <span className="text-slate-500">Monto Bruto</span>
                              <span className="font-medium">{formatCLP(formData.honorariosBruto || 0)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">Retención (13.75%)</span>
                              <span className="font-medium text-red-600">
                                -{formatCLP((formData.honorariosBruto || 0) * HONORARIOS_RETENCION_2025)}
                              </span>
                            </div>
                            <div className="flex justify-between pt-2 border-t border-slate-200">
                              <span className="text-slate-700 font-semibold">Líquido Colaborador</span>
                              <span className="font-bold text-emerald-600">
                                {formatCLP((formData.honorariosBruto || 0) * (1 - HONORARIOS_RETENCION_2025))}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="bg-indigo-50 rounded-lg p-4 border border-indigo-200">
                          <div className="flex justify-between items-center">
                            <span className="font-semibold text-slate-700">Costo Empresa</span>
                            <span className="text-xl font-bold text-indigo-600">
                              {formatCLP(formData.honorariosBruto || 0)}
                            </span>
                          </div>
                          <p className="text-xs text-indigo-600 mt-1">
                            Monto bruto = costo total para la empresa
                          </p>
                        </div>

                        <div className="bg-amber-50 rounded-lg p-4 border border-amber-200">
                          <p className="text-sm text-amber-700">
                            <strong>Nota:</strong> La retención del 13.75% la realiza el SII al momento de la emisión de la boleta. El colaborador la puede usar como crédito en su declaración anual.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-8 text-slate-400">
                        <FileText size={48} className="mx-auto mb-3 opacity-50" />
                        <p>Ingresa el monto bruto de la boleta</p>
                      </div>
                    )
                  ) : (
                    /* Preview para Empleados */
                    formData.agreedNetSalary > 0 ? (
                      <div className="space-y-6">
                        {/* Líquido Pactado */}
                        <div className="bg-emerald-50 rounded-lg p-4 border border-emerald-200">
                          <div className="flex justify-between items-center">
                            <span className="font-semibold text-slate-700">Líquido Pactado</span>
                            <span className="text-2xl font-bold text-emerald-600">
                              {formatCLP(formData.agreedNetSalary)}
                            </span>
                          </div>
                          <p className="text-xs text-emerald-600 mt-1">
                            Lo que recibe el empleado en su cuenta
                          </p>
                        </div>

                        {/* Asignaciones No Imponibles */}
                        {((formData.colpiAllowance || 0) + (formData.movilizacionAllowance || 0) + (formData.teleworkAllowance || 0)) > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-slate-600 mb-2">Asignaciones No Imponibles</h4>
                            <div className="bg-white rounded-lg p-3 space-y-2 text-sm border border-slate-200">
                              {(formData.colpiAllowance || 0) > 0 && (
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Colación</span>
                                  <span>{formatCLP(formData.colpiAllowance || 0)}</span>
                                </div>
                              )}
                              {(formData.movilizacionAllowance || 0) > 0 && (
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Movilización</span>
                                  <span>{formatCLP(formData.movilizacionAllowance || 0)}</span>
                                </div>
                              )}
                              {(formData.teleworkAllowance || 0) > 0 && (
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Teletrabajo</span>
                                  <span>{formatCLP(formData.teleworkAllowance || 0)}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Configuración Previsional */}
                        <div>
                          <h4 className="text-sm font-medium text-slate-600 mb-2">Configuración Previsional</h4>
                          <div className="bg-white rounded-lg p-3 space-y-2 text-sm border border-slate-200">
                            <div className="flex justify-between">
                              <span className="text-slate-500">AFP</span>
                              <span className="font-medium">{formData.afpType} ({formData.afpRate}%)</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">Salud</span>
                              <span className="font-medium">
                                {formData.healthType === 'ISAPRE' && formData.isapreUf
                                  ? `ISAPRE (${formData.isapreUf} UF)`
                                  : 'FONASA (7%)'}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">Gratificación</span>
                              <span className="font-medium">{formData.hasGratification ? 'Sí (25%)' : 'No'}</span>
                            </div>
                          </div>
                        </div>

                        {/* Info */}
                        <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                          <p className="text-sm text-blue-700">
                            <strong>Nota:</strong> El sueldo bruto, descuentos y costo empresa se calculan automáticamente al generar la nómina mensual, usando los valores de UF y UTM del mes correspondiente.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-8 text-slate-400">
                        <Calculator size={48} className="mx-auto mb-3 opacity-50" />
                        <p>Ingresa el sueldo líquido pactado para continuar</p>
                      </div>
                    )
                  )}
                </div>
              </div>

              {/* Form Actions */}
              <div className="flex justify-end gap-3 mt-6 pt-6 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition flex items-center gap-2"
                >
                  {editingEmployee
                    ? 'Guardar Cambios'
                    : (formData.contractType === 'HONORARIOS' ? 'Agregar Colaborador' : 'Agregar Empleado')
                  }
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
