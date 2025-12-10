import { Employee, SalaryCalculation, CHILE_LABOR_CONSTANTS } from '../types';

/**
 * Calculadora de sueldos para Chile
 * Implementa los cálculos de Previred/liquidación de sueldos
 */

/**
 * Tramos de Impuesto Único 2024 (en UTM)
 * Fuente: SII Chile
 */
const INCOME_TAX_BRACKETS = [
  { from: 0, to: 13.5, rate: 0, deduction: 0 },
  { from: 13.5, to: 30, rate: 0.04, deduction: 0.54 },
  { from: 30, to: 50, rate: 0.08, deduction: 1.74 },
  { from: 50, to: 70, rate: 0.135, deduction: 4.49 },
  { from: 70, to: 90, rate: 0.23, deduction: 11.14 },
  { from: 90, to: 120, rate: 0.304, deduction: 17.8 },
  { from: 120, to: 310, rate: 0.35, deduction: 23.32 },
  { from: 310, to: Infinity, rate: 0.40, deduction: 38.82 },
];

/**
 * Calcula el Impuesto Único de Segunda Categoría
 * @param taxableIncome - Base imponible (Total Imponible - Descuentos Previsionales)
 * @param utm - Valor de la UTM del mes
 */
export function calculateIncomeTax(taxableIncome: number, utm: number): number {
  const taxableInUTM = taxableIncome / utm;

  for (const bracket of INCOME_TAX_BRACKETS) {
    if (taxableInUTM > bracket.from && taxableInUTM <= bracket.to) {
      const tax = (taxableInUTM * bracket.rate - bracket.deduction) * utm;
      return Math.max(0, Math.round(tax));
    }
  }

  // Último tramo (> 310 UTM)
  const lastBracket = INCOME_TAX_BRACKETS[INCOME_TAX_BRACKETS.length - 1];
  const tax = (taxableInUTM * lastBracket.rate - lastBracket.deduction) * utm;
  return Math.max(0, Math.round(tax));
}

/**
 * Calcula la liquidación completa de un empleado
 * @param employee - Datos del empleado
 * @param ufValue - Valor actual de la UF en CLP
 * @param utm - Valor de la UTM del mes (default: ~69.000 para 2024)
 * @param imm - Ingreso Mínimo Mensual (opcional, usa constante si no se proporciona)
 */
export function calculateSalary(
  employee: Employee,
  ufValue: number,
  utm: number = 69265, // UTM Octubre 2024
  imm: number = CHILE_LABOR_CONSTANTS.IMM
): SalaryCalculation {
  const {
    grossSalary = 0,
    afpRate = 10.58,
    healthType = 'FONASA',
    isapreUf = 0,
    healthRate = 0.07,
    afcWorkerRate = 0.006,
    afcEmployerRate = 0.024,
    mutualRate = 0.0093,
    hasGratification = true,
    colpiAllowance = 0,
    movilizacionAllowance = 0,
    teleworkAllowance = 0,
  } = employee;

  // Compatibilidad con campos antiguos
  const lunchAllowance = colpiAllowance;
  const transportAllowance = movilizacionAllowance;

  // 1. Calcular gratificación legal (25% del sueldo, tope 4.75 IMM ANUAL / 12 meses)
  // El tope es 4.75 IMM al año, dividido en 12 meses = ~197.917 CLP/mes con IMM de 500.000
  let gratification = 0;
  if (hasGratification) {
    const gratificationLimitMonthly = (imm * CHILE_LABOR_CONSTANTS.GRATIFICATION_TOPE_IMM) / 12;
    const gratificationCalculated = grossSalary * CHILE_LABOR_CONSTANTS.GRATIFICATION_RATE;
    gratification = Math.min(gratificationCalculated, gratificationLimitMonthly);
  }

  // 2. Total imponible (sueldo bruto + gratificación)
  const totalImponible = grossSalary + gratification;

  // 3. Calcular topes en CLP
  const topeAFPSalud = CHILE_LABOR_CONSTANTS.AFP_TOPE_UF * ufValue;
  const topeAFC = CHILE_LABOR_CONSTANTS.AFC_TOPE_UF * ufValue;

  // 4. Base para AFP (con tope de 81.6 UF)
  const baseAFP = Math.min(totalImponible, topeAFPSalud);

  // 5. Descuento AFP
  const afpAmount = Math.round(baseAFP * (afpRate / 100));

  // 6. Descuento Salud
  const baseSalud = Math.min(totalImponible, topeAFPSalud);
  let healthAmount = Math.round(baseSalud * healthRate);

  // Si es ISAPRE y el plan cuesta más que el 7%, el trabajador paga la diferencia
  if (healthType === 'ISAPRE' && isapreUf) {
    const isapreCLP = Math.round(isapreUf * ufValue);
    if (isapreCLP > healthAmount) {
      healthAmount = isapreCLP;
    }
  }

  // 7. Descuento AFC trabajador (0.6%, con tope de 122.6 UF)
  const baseAFC = Math.min(totalImponible, topeAFC);
  const afcWorkerAmount = Math.round(baseAFC * afcWorkerRate);

  // 8. Base para Impuesto Único (Total Imponible - Descuentos Previsionales)
  const taxableIncome = totalImponible - afpAmount - healthAmount - afcWorkerAmount;

  // 9. Calcular Impuesto Único
  const incomeTax = calculateIncomeTax(taxableIncome, utm);

  // 10. Total descuentos legales
  const totalDescuentos = afpAmount + healthAmount + afcWorkerAmount + incomeTax;

  // 11. Total haberes (imponible + no imponibles)
  const totalHaberes = totalImponible + transportAllowance + lunchAllowance + teleworkAllowance;

  // 12. Sueldo líquido
  const netSalary = totalHaberes - totalDescuentos;

  // ============ COSTOS EMPLEADOR ============

  // AFC empleador (2.4%, con tope de 122.6 UF)
  const afcEmployerAmount = Math.round(baseAFC * afcEmployerRate);

  // SIS - Seguro Invalidez y Sobrevivencia (1.41%, pagado por empleador)
  const sisAmount = Math.round(baseAFP * CHILE_LABOR_CONSTANTS.SIS_RATE);

  // Mutual de Seguridad (~0.93%, pagado por empleador)
  const mutualAmount = Math.round(totalImponible * mutualRate);

  // Costo total para la empresa
  const totalEmployerCost =
    grossSalary +
    gratification +
    transportAllowance +
    lunchAllowance +
    teleworkAllowance +
    afcEmployerAmount +
    sisAmount +
    mutualAmount;

  return {
    // Haberes
    grossSalary,
    gratification: Math.round(gratification),
    transportAllowance,
    lunchAllowance,
    teleworkAllowance,
    totalHaberes: Math.round(totalHaberes),

    // Descuentos trabajador
    afpAmount,
    healthAmount,
    afcWorkerAmount,
    incomeTax,
    totalDescuentos,

    // Sueldo líquido
    netSalary: Math.round(netSalary),

    // Costos empleador
    afcEmployerAmount,
    mutualAmount,
    sisAmount,
    totalEmployerCost: Math.round(totalEmployerCost),

    // Info adicional
    taxableIncome: Math.round(taxableIncome),
  };
}

/**
 * Calcula el costo total de la nómina para un mes
 * @param employees - Lista de empleados activos
 * @param ufValue - Valor actual de la UF
 */
export function calculatePayroll(employees: Employee[], ufValue: number): {
  totalNetSalaries: number;
  totalEmployerCost: number;
  employeeCount: number;
  breakdown: Array<{
    employeeId: string;
    employeeName: string;
    netSalary: number;
    employerCost: number;
  }>;
} {
  const activeEmployees = employees.filter(e => e.isActive);

  const breakdown = activeEmployees.map(employee => {
    const calc = calculateSalary(employee, ufValue);
    return {
      employeeId: employee.id,
      employeeName: employee.name,
      netSalary: calc.netSalary,
      employerCost: calc.totalEmployerCost,
    };
  });

  return {
    totalNetSalaries: breakdown.reduce((sum, e) => sum + e.netSalary, 0),
    totalEmployerCost: breakdown.reduce((sum, e) => sum + e.employerCost, 0),
    employeeCount: activeEmployees.length,
    breakdown,
  };
}

/**
 * Formatea un RUT chileno con puntos y guión
 * @param rut - RUT sin formato (ej: "12345678K")
 */
export function formatRut(rut: string): string {
  // Limpiar el RUT
  const cleaned = rut.replace(/[^0-9kK]/g, '').toUpperCase();

  if (cleaned.length < 2) return rut;

  const body = cleaned.slice(0, -1);
  const dv = cleaned.slice(-1);

  // Agregar puntos cada 3 dígitos desde la derecha
  const formattedBody = body.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  return `${formattedBody}-${dv}`;
}

/**
 * Valida un RUT chileno
 * @param rut - RUT a validar (con o sin formato)
 */
export function validateRut(rut: string): boolean {
  // Limpiar el RUT
  const cleaned = rut.replace(/[^0-9kK]/g, '').toUpperCase();

  if (cleaned.length < 2) return false;

  const body = cleaned.slice(0, -1);
  const dv = cleaned.slice(-1);

  // Calcular dígito verificador
  let sum = 0;
  let multiplier = 2;

  for (let i = body.length - 1; i >= 0; i--) {
    sum += parseInt(body[i]) * multiplier;
    multiplier = multiplier === 7 ? 2 : multiplier + 1;
  }

  const expectedDv = 11 - (sum % 11);
  let calculatedDv: string;

  if (expectedDv === 11) calculatedDv = '0';
  else if (expectedDv === 10) calculatedDv = 'K';
  else calculatedDv = expectedDv.toString();

  return dv === calculatedDv;
}

/**
 * Formatea un monto en CLP
 */
export function formatCLP(amount: number): string {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount);
}

/**
 * Calcula el sueldo bruto necesario para llegar a un líquido pactado.
 * Usa iteración porque el impuesto único depende del bruto de forma no lineal.
 */
export function calculateFromNetSalary(
  targetNetSalary: number,
  employee: Employee,
  ufValue: number,
  utm: number = 69542,
  imm: number = CHILE_LABOR_CONSTANTS.IMM
): SalaryCalculation {
  const {
    afpRate = 10.58,
    healthType = 'FONASA',
    isapreUf = 0,
    afcWorkerRate = 0.006,
    afcEmployerRate = 0.024,
    mutualRate = 0.0093,
    hasGratification = true,
    colpiAllowance = 0,
    movilizacionAllowance = 0,
    teleworkAllowance = 0,
  } = employee;

  const topeAFPSalud = CHILE_LABOR_CONSTANTS.AFP_TOPE_UF * ufValue;
  const topeAFC = CHILE_LABOR_CONSTANTS.AFC_TOPE_UF * ufValue;

  // Asignaciones no imponibles
  const totalNoImponible = colpiAllowance + movilizacionAllowance + teleworkAllowance;

  // El líquido objetivo incluye las asignaciones no imponibles
  const liquidoImponibleObjetivo = targetNetSalary - totalNoImponible;

  // Tope gratificación mensual
  const gratificationLimitMonthly = (imm * CHILE_LABOR_CONSTANTS.GRATIFICATION_TOPE_IMM) / 12;

  // Usamos iteración para encontrar el sueldo base correcto
  let sueldoBase = liquidoImponibleObjetivo * 1.25;
  let iterations = 0;
  const maxIterations = 50;
  const tolerance = 100;

  while (iterations < maxIterations) {
    // Calcular gratificación
    let gratification = 0;
    if (hasGratification) {
      gratification = Math.min(sueldoBase * CHILE_LABOR_CONSTANTS.GRATIFICATION_RATE, gratificationLimitMonthly);
    }

    // Base imponible = sueldo base + gratificación
    const totalImponible = sueldoBase + gratification;

    // AFP (con tope)
    const baseAFP = Math.min(totalImponible, topeAFPSalud);
    const afpAmount = Math.round(baseAFP * (afpRate / 100));

    // Salud (con tope)
    const baseSalud = Math.min(totalImponible, topeAFPSalud);
    let healthAmount = Math.round(baseSalud * 0.07);

    // Si es ISAPRE y el plan cuesta más que el 7%
    if (healthType === 'ISAPRE' && isapreUf) {
      const isapreCLP = Math.round(isapreUf * ufValue);
      if (isapreCLP > healthAmount) {
        healthAmount = isapreCLP;
      }
    }

    // AFC trabajador (con tope)
    const baseAFC = Math.min(totalImponible, topeAFC);
    const afcWorkerAmount = Math.round(baseAFC * afcWorkerRate);

    // Renta tributable (para impuesto único)
    const taxableIncome = totalImponible - afpAmount - healthAmount - afcWorkerAmount;

    // Impuesto único
    const incomeTax = calculateIncomeTax(taxableIncome, utm);

    // Total descuentos
    const totalDescuentos = afpAmount + healthAmount + afcWorkerAmount + incomeTax;

    // Líquido calculado (sin asignaciones no imponibles)
    const liquidoCalculado = totalImponible - totalDescuentos;

    // Verificar si llegamos al objetivo
    const diferencia = liquidoImponibleObjetivo - liquidoCalculado;

    if (Math.abs(diferencia) <= tolerance) {
      // Calcular aportes empleador
      const afcEmployerAmount = Math.round(baseAFC * afcEmployerRate);
      const sisAmount = Math.round(baseAFP * CHILE_LABOR_CONSTANTS.SIS_RATE);
      const mutualAmount = Math.round(totalImponible * mutualRate);

      const totalHaberes = totalImponible + totalNoImponible;
      const netSalary = liquidoCalculado + totalNoImponible;

      const totalEmployerCost = sueldoBase + gratification + totalNoImponible + afcEmployerAmount + sisAmount + mutualAmount;

      return {
        grossSalary: Math.round(sueldoBase),
        gratification: Math.round(gratification),
        transportAllowance: movilizacionAllowance,
        lunchAllowance: colpiAllowance,
        teleworkAllowance,
        totalHaberes: Math.round(totalHaberes),

        afpAmount,
        healthAmount,
        afcWorkerAmount,
        incomeTax,
        totalDescuentos,

        netSalary: Math.round(netSalary),

        afcEmployerAmount,
        mutualAmount,
        sisAmount,
        totalEmployerCost: Math.round(totalEmployerCost),

        taxableIncome: Math.round(taxableIncome),
      };
    }

    // Ajustar sueldo base para la siguiente iteración
    sueldoBase += diferencia * 0.8;
    iterations++;
  }

  // Si no converge, retornar con valores en 0
  return {
    grossSalary: 0,
    gratification: 0,
    transportAllowance: 0,
    lunchAllowance: 0,
    teleworkAllowance: 0,
    totalHaberes: 0,
    afpAmount: 0,
    healthAmount: 0,
    afcWorkerAmount: 0,
    incomeTax: 0,
    totalDescuentos: 0,
    netSalary: 0,
    afcEmployerAmount: 0,
    mutualAmount: 0,
    sisAmount: 0,
    totalEmployerCost: 0,
    taxableIncome: 0,
  };
}

/**
 * Calcula la liquidación de un empleado.
 * Si tiene agreedNetSalary y no tiene grossSalary, usa cálculo inverso.
 */
export function calculateEmployeeSalary(
  employee: Employee,
  ufValue: number,
  utm: number = 69542,
  imm: number = CHILE_LABOR_CONSTANTS.IMM
): SalaryCalculation {
  // Si tiene líquido pactado y no tiene bruto definido, usar cálculo inverso
  if (employee.agreedNetSalary && employee.agreedNetSalary > 0 && (!employee.grossSalary || employee.grossSalary === 0)) {
    return calculateFromNetSalary(employee.agreedNetSalary, employee, ufValue, utm, imm);
  }
  // Si tiene bruto definido, usar cálculo normal
  return calculateSalary(employee, ufValue, utm, imm);
}
