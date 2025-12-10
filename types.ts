
export enum ProjectStatus {
  PLANNING = 'Planificación',
  IN_PROGRESS = 'En Progreso',
  REVIEW = 'Revisión',
  COMPLETED = 'Completado',
  ON_HOLD = 'Pausado'
}

export enum ServiceType {
  SEO = 'SEO',
  SEM = 'SEM / Ads',
  SOCIAL_MEDIA = 'Social Media',
  WEB_DEV = 'Desarrollo Web',
  EMAIL_MARKETING = 'Email Marketing',
  BRANDING = 'Branding'
}

export enum LeadStatus {
  NEW = 'Nuevo Lead',
  CONTACTED = 'Contactado',
  PROPOSAL = 'Propuesta Enviada',
  NEGOTIATION = 'Negociación',
  WON = 'Ganado',
  LOST = 'Perdido'
}

export type Currency = 'CLP' | 'UF' | 'USD';

export type BillingStatus = 'FULL' | 'NOT_APPLICABLE' | 'PARTIAL' | 'CUSTOM';

export type PaymentStatus = 'PENDING' | 'INVOICED' | 'PAID';

export interface ProjectPayment {
  percentage: number; // e.g., 50
  amount: number; // Calculated amount in CLP
  originalAmount: number; // In original currency
  dueDate: string; // Expected payment date
  status: PaymentStatus;
  invoiceNumber?: string;
  paidDate?: string;
}

export interface MonthlyAdjustment {
  status: BillingStatus;
  daysActive?: number; // If partial, how many days to bill (e.g. 15 for half month)
  customAmount?: number; // Monto real cobrado (en la moneda del cliente: UF o CLP)
  customAmountCLP?: number; // Monto real en CLP (para historial)
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  avatar: string;
}

export interface FileAttachment {
  id: string;
  name: string;
  url: string; // Simulated URL
  type: string;
}

export interface Project {
  id: string;
  clientId: string;
  name: string;
  serviceType: ServiceType;
  ownerId: string; // TeamMember ID
  status: ProjectStatus;
  startDate: string; // Project start date
  dueDate: string; // Project end/delivery date
  description: string;
  budget: number; // The calculated CLP value for reports
  originalAmount: number; // The value entered by user (e.g., 25)
  currency: Currency; // The currency selected (e.g., 'UF')
  files: FileAttachment[];
  payments: ProjectPayment[]; // Payment schedule (e.g., 50% start, 50% end)
}

export interface Client {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  monthlyFee: number; // Calculated CLP value
  originalAmount: number; // Value entered by user
  currency: Currency; // Selected currency
  isActive: boolean; // true = cliente activo, false = ex-cliente (terminó relación)
  billingSchedule: Record<string, MonthlyAdjustment>; // Key: "YYYY-M" -> Exception
  onboardingDate: string; // Fecha de inicio de la relación
  terminationDate?: string; // Fecha de término (último mes de facturación)
}

export interface Lead {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  serviceInterest: ServiceType;
  estimatedValue: number; // Calculated CLP value
  originalAmount: number; // Value entered by user
  currency: Currency; // Selected currency (UF or CLP)
  status: LeadStatus;
  requirements: string; // What are they looking for?
  files: FileAttachment[]; // Proposals, RFPs
  createdAt: string;
  clientId?: string; // If this is an opportunity for existing client
}

export interface AgencyData {
  clients: Client[];
  projects: Project[];
  team: TeamMember[];
  leads: Lead[];
  employees: Employee[];
  expenses: Expense[];
}

// ===================== EMPLEADOS Y CÁLCULOS LABORALES CHILE =====================

export type AFPType = 'CAPITAL' | 'CUPRUM' | 'HABITAT' | 'MODELO' | 'PLANVITAL' | 'PROVIDA' | 'UNO';

export type HealthType = 'FONASA' | 'ISAPRE';

// Tasas AFP actualizadas 2024 (comisión + 10% obligatorio)
export const AFP_RATES: Record<AFPType, { commission: number; total: number; name: string }> = {
  CAPITAL: { commission: 1.44, total: 11.44, name: 'AFP Capital' },
  CUPRUM: { commission: 1.44, total: 11.44, name: 'AFP Cuprum' },
  HABITAT: { commission: 1.27, total: 11.27, name: 'AFP Habitat' },
  MODELO: { commission: 0.58, total: 10.58, name: 'AFP Modelo' },
  PLANVITAL: { commission: 1.16, total: 11.16, name: 'AFP PlanVital' },
  PROVIDA: { commission: 1.45, total: 11.45, name: 'AFP Provida' },
  UNO: { commission: 0.46, total: 10.46, name: 'AFP Uno' },
};

// Constantes laborales Chile 2024
export const CHILE_LABOR_CONSTANTS = {
  IMM: 529000, // Ingreso Mínimo Mensual (ajustado para coincidir con cálculos Previred 2024)
  AFP_TOPE_UF: 81.6, // Tope imponible AFP y Salud
  AFC_TOPE_UF: 122.6, // Tope imponible AFC
  HEALTH_RATE: 0.07, // 7% salud obligatorio
  AFC_WORKER_RATE: 0.006, // 0.6% trabajador
  AFC_EMPLOYER_RATE: 0.024, // 2.4% empleador
  SIS_RATE: 0.0141, // 1.41% Seguro Invalidez Sobrevivencia (empleador)
  MUTUAL_RATE: 0.0093, // 0.93% Mutual (empleador)
  GRATIFICATION_RATE: 0.25, // 25% del sueldo
  GRATIFICATION_TOPE_IMM: 4.75, // Tope en IMM
};

// Tipo de contrato
export type ContractType = 'EMPLEADO' | 'HONORARIOS';

export interface Employee {
  id: string;
  rut: string;
  name: string;
  email?: string;
  phone?: string;
  position: string;
  department?: string;
  hireDate: string;
  terminationDate?: string;
  isActive: boolean;

  // Tipo de contrato (EMPLEADO = contrato laboral, HONORARIOS = boleta)
  contractType: ContractType;

  // Salario - EL CAMPO PRINCIPAL ES EL LÍQUIDO PACTADO
  agreedNetSalary: number; // Sueldo líquido pactado con el empleado (lo que recibe en su cuenta)
  grossSalary?: number; // Sueldo bruto (calculado automáticamente a partir del líquido)

  // Honorarios (solo para contractType === 'HONORARIOS')
  honorariosBruto?: number; // Monto bruto de la boleta
  retencionHonorarios?: number; // Retención del 13.75% (2025)

  // AFP (solo para EMPLEADO)
  afpType?: AFPType;
  afpRate?: number;

  // Salud (solo para EMPLEADO)
  healthType?: HealthType;
  isapreName?: string;
  isapreUf?: number; // Plan ISAPRE en UF
  healthRate?: number; // 7% base

  // AFC (Seguro Cesantía) (solo para EMPLEADO)
  afcWorkerRate?: number; // 0.6% trabajador
  afcEmployerRate?: number; // 2.4% empleador

  // Mutual (solo para EMPLEADO)
  mutualRate?: number; // ~0.93%

  // Beneficios (solo para EMPLEADO)
  hasGratification?: boolean;
  colpiAllowance?: number; // Asignación Colación (no imponible)
  movilizacionAllowance?: number; // Asignación Movilización (no imponible)
  teleworkAllowance?: number; // Asignación teletrabajo (no imponible)

  avatar?: string;
  notes?: string;
}

export interface SalaryCalculation {
  // Haberes
  grossSalary: number;
  gratification: number;
  transportAllowance: number;
  lunchAllowance: number;
  teleworkAllowance: number;
  totalHaberes: number;

  // Descuentos trabajador
  afpAmount: number;
  healthAmount: number;
  afcWorkerAmount: number;
  incomeTax: number; // Impuesto Único
  totalDescuentos: number;

  // Sueldo líquido
  netSalary: number;

  // Costos empleador
  afcEmployerAmount: number;
  mutualAmount: number;
  sisAmount: number;
  totalEmployerCost: number; // Costo total para la empresa

  // Información adicional
  taxableIncome: number; // Base imponible para impuesto único
}

// ===================== GASTOS =====================

export type ExpenseCategory =
  | 'SOFTWARE'
  | 'ARRIENDO'
  | 'SERVICIOS_BASICOS'
  | 'MARKETING'
  | 'EQUIPAMIENTO'
  | 'CONTABILIDAD'
  | 'LEGAL'
  | 'IMPUESTOS'
  | 'BANCARIOS'
  | 'OTROS';

export type ExpenseType = 'FIXED' | 'VARIABLE';

export const EXPENSE_CATEGORIES: Record<ExpenseCategory, { label: string; icon: string; color: string }> = {
  SOFTWARE: { label: 'Software & SaaS', icon: 'Cloud', color: '#6366f1' },
  ARRIENDO: { label: 'Arriendo', icon: 'Building2', color: '#8b5cf6' },
  SERVICIOS_BASICOS: { label: 'Servicios Básicos', icon: 'Zap', color: '#f59e0b' },
  MARKETING: { label: 'Marketing & Publicidad', icon: 'Megaphone', color: '#ec4899' },
  EQUIPAMIENTO: { label: 'Equipamiento', icon: 'Monitor', color: '#14b8a6' },
  CONTABILIDAD: { label: 'Contabilidad', icon: 'Calculator', color: '#64748b' },
  LEGAL: { label: 'Legal', icon: 'Scale', color: '#78716c' },
  IMPUESTOS: { label: 'Impuestos', icon: 'Receipt', color: '#ef4444' },
  BANCARIOS: { label: 'Gastos Bancarios', icon: 'Landmark', color: '#0ea5e9' },
  OTROS: { label: 'Otros', icon: 'MoreHorizontal', color: '#94a3b8' },
};

// Ajuste mensual para gastos recurrentes (por si un mes es diferente)
export interface ExpenseMonthlyAdjustment {
  amount: number; // Monto en moneda original para este mes específico
  amountCLP: number; // Monto en CLP
  isActive: boolean; // true = aplica este mes, false = no aplica
  note?: string; // Nota opcional (ej: "Promoción", "Sin cobro", etc.)

  // Registro de factura para este mes
  invoiceDate?: string; // Fecha de la factura/cargo (YYYY-MM-DD)
  invoiceNumber?: string; // Número de factura
  exchangeRate?: number; // Tipo de cambio usado (USD o UF en esa fecha)
  exchangeRateDate?: string; // Fecha del tipo de cambio (por si difiere de invoiceDate)
}

export interface Expense {
  id: string;
  name: string;
  description?: string;
  amount: number; // Monto base en CLP calculado
  originalAmount: number; // Monto base en moneda original
  currency: Currency;

  category: ExpenseCategory;
  subcategory?: string;
  expenseType: ExpenseType;

  expenseDate: string;

  // Recurrencia (solo para FIXED)
  isRecurring: boolean;
  recurrenceDay?: number; // 1-28
  startDate?: string;
  endDate?: string;

  // Schedule mensual para ajustes (key: "YYYY-M" -> adjustment)
  // Si no hay entrada para un mes, usa el monto base
  monthlySchedule?: Record<string, ExpenseMonthlyAdjustment>;

  provider?: string;
  invoiceNumber?: string;
}

// ===================== MÉTRICAS FINANCIERAS =====================

export interface MonthlyFinancialSummary {
  month: string; // YYYY-MM

  // Ingresos
  recurringRevenue: number;
  projectRevenue: number;
  totalRevenue: number;

  // Gastos
  fixedExpenses: number;
  variableExpenses: number;
  payrollCost: number; // Costo total nómina empleados (incluye empleador)
  honorariosCost: number; // Costo boletas honorarios (monto bruto)
  totalExpenses: number;

  // Métricas
  grossProfit: number; // Ingresos - Gastos
  profitMargin: number; // % rentabilidad
  cashFlow: number; // Flujo de caja neto
}

export interface ClientProfitability {
  clientId: string;
  clientName: string;
  revenue: number;
  allocatedCosts: number;
  profit: number;
  profitMargin: number;
}

// ===================== NÓMINA MENSUAL =====================

export type PayrollStatus = 'DRAFT' | 'CONFIRMED' | 'PAID';

// Período de nómina (un registro por mes)
export interface PayrollPeriod {
  id: string;
  yearMonth: string; // YYYY-MM (ej: "2024-10")

  // Valores económicos del período
  ufValue: number;
  utmValue: number;
  immValue: number;

  // Estado
  status: PayrollStatus;

  // Totales calculados
  totalNetSalaries: number;
  totalEmployerCost: number;
  employeeCount: number;

  // Fechas
  createdAt: string;
  confirmedAt?: string;
  paidAt?: string;

  notes?: string;
}

// Liquidación individual de un empleado en un período
export interface PayrollEntry {
  id: string;
  payrollPeriodId: string;
  employeeId: string;

  // Snapshot de datos del empleado al momento de la liquidación
  employeeName: string;
  employeeRut: string;
  position: string;

  // Haberes
  grossSalary: number;
  gratification: number;
  transportAllowance: number;
  lunchAllowance: number;
  teleworkAllowance: number;
  otherBonuses: number; // Bonos adicionales del mes
  totalHaberes: number;

  // Descuentos trabajador
  afpType: string;
  afpAmount: number;
  healthType: string;
  healthAmount: number;
  afcWorkerAmount: number;
  incomeTax: number;
  otherDeductions: number; // Préstamos, anticipos, etc.
  totalDescuentos: number;

  // Sueldo líquido
  netSalary: number;

  // Costos empleador
  afcEmployerAmount: number;
  mutualAmount: number;
  sisAmount: number;
  totalEmployerCost: number;

  // Información adicional
  taxableIncome: number;
  daysWorked: number; // Por defecto 30, pero permite ajuste

  notes?: string;
}
