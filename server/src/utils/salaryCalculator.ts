/**
 * Calculadora de Sueldos Chile - Cálculo Inverso
 *
 * Dado un sueldo líquido pactado, calcula el sueldo bruto necesario
 * y todos los descuentos/aportes para Previred.
 */

interface EmployeeConfig {
  afpRate: number; // Ej: 10.46 para AFP UNO
  healthType: 'FONASA' | 'ISAPRE';
  isapreUf?: number; // Plan ISAPRE en UF (ej: 3.55)
  hasGratification: boolean;
  colacionAllowance?: number; // Asignación colación (no imponible)
  movilizacionAllowance?: number; // Asignación movilización (no imponible)
  teleworkAllowance?: number; // Asignación teletrabajo (no imponible)
}

interface EconomicValues {
  ufValue: number;
  utmValue: number;
  immValue: number;
}

interface SalaryResult {
  // Haberes
  sueldoBase: number;
  gratificacion: number;
  colacionAllowance: number;
  movilizacionAllowance: number;
  teleworkAllowance: number;
  totalHaberes: number;

  // Descuentos trabajador (van a Previred)
  afpAmount: number;
  saludAmount: number;
  afcWorkerAmount: number;
  impuestoUnico: number;
  totalDescuentosTrabajador: number;

  // Líquido
  liquidoAPagar: number;

  // Aportes empleador (también van a Previred)
  afcEmployerAmount: number;
  sisAmount: number;
  mutualAmount: number;
  totalAportesEmpleador: number;

  // Totales
  totalPrevired: number; // Todo lo que pagas a Previred
  costoTotalEmpresa: number; // Líquido + Previred

  // Info adicional
  baseImponible: number;
  rentaTributable: number;
}

// Constantes Chile 2024/2025
const AFP_TOPE_UF = 81.6;
const AFC_TOPE_UF = 122.6;
const HEALTH_RATE = 0.07;
const AFC_WORKER_RATE = 0.006;
const AFC_EMPLOYER_RATE = 0.024;
const SIS_RATE = 0.0141;
const MUTUAL_RATE = 0.0093;
const GRATIFICATION_RATE = 0.25;
const GRATIFICATION_TOPE_IMM = 4.75;

// Tramos Impuesto Único 2024/2025 (en UTM)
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

function calculateIncomeTax(rentaTributable: number, utmValue: number): number {
  const rentaInUTM = rentaTributable / utmValue;

  for (const bracket of INCOME_TAX_BRACKETS) {
    if (rentaInUTM > bracket.from && rentaInUTM <= bracket.to) {
      const tax = (rentaInUTM * bracket.rate - bracket.deduction) * utmValue;
      return Math.max(0, Math.round(tax));
    }
  }

  const lastBracket = INCOME_TAX_BRACKETS[INCOME_TAX_BRACKETS.length - 1];
  const tax = (rentaInUTM * lastBracket.rate - lastBracket.deduction) * utmValue;
  return Math.max(0, Math.round(tax));
}

/**
 * Calcula el sueldo bruto necesario para llegar a un líquido pactado.
 * Usa iteración porque el impuesto único depende del bruto de forma no lineal.
 */
export function calculateFromNetSalary(
  targetNetSalary: number,
  employee: EmployeeConfig,
  economic: EconomicValues,
  otherBonuses: number = 0 // Bonos adicionales del mes (imponibles)
): SalaryResult {
  const { ufValue, utmValue, immValue } = economic;
  const topeAFPSalud = AFP_TOPE_UF * ufValue;
  const topeAFC = AFC_TOPE_UF * ufValue;

  // Asignaciones no imponibles
  const colacionAllowance = employee.colacionAllowance || 0;
  const movilizacionAllowance = employee.movilizacionAllowance || 0;
  const teleworkAllowance = employee.teleworkAllowance || 0;
  const totalNoImponible = colacionAllowance + movilizacionAllowance + teleworkAllowance;

  // El líquido objetivo incluye las asignaciones no imponibles
  // Entonces el líquido "imponible" es: targetNetSalary - totalNoImponible
  const liquidoImponibleObjetivo = targetNetSalary - totalNoImponible;

  // Tope gratificación mensual
  const gratificationLimitMonthly = (immValue * GRATIFICATION_TOPE_IMM) / 12;

  // Usamos iteración para encontrar el sueldo base correcto
  // Empezamos con una estimación inicial
  let sueldoBase = liquidoImponibleObjetivo * 1.25; // Estimación inicial
  let iterations = 0;
  const maxIterations = 50;
  const tolerance = 100; // Tolerancia de $100

  while (iterations < maxIterations) {
    // Calcular gratificación
    let gratificacion = 0;
    if (employee.hasGratification) {
      gratificacion = Math.min(sueldoBase * GRATIFICATION_RATE, gratificationLimitMonthly);
    }

    // Base imponible = sueldo base + gratificación + bonos
    const baseImponible = sueldoBase + gratificacion + otherBonuses;

    // AFP (con tope)
    const baseAFP = Math.min(baseImponible, topeAFPSalud);
    const afpAmount = Math.round(baseAFP * (employee.afpRate / 100));

    // Salud (con tope)
    const baseSalud = Math.min(baseImponible, topeAFPSalud);
    let saludAmount = Math.round(baseSalud * HEALTH_RATE);

    // Si es ISAPRE y el plan cuesta más que el 7%, se paga el plan completo
    if (employee.healthType === 'ISAPRE' && employee.isapreUf) {
      const isapreCLP = Math.round(employee.isapreUf * ufValue);
      if (isapreCLP > saludAmount) {
        saludAmount = isapreCLP;
      }
    }

    // AFC trabajador (con tope)
    const baseAFC = Math.min(baseImponible, topeAFC);
    const afcWorkerAmount = Math.round(baseAFC * AFC_WORKER_RATE);

    // Renta tributable (para impuesto único)
    const rentaTributable = baseImponible - afpAmount - saludAmount - afcWorkerAmount;

    // Impuesto único
    const impuestoUnico = calculateIncomeTax(rentaTributable, utmValue);

    // Total descuentos
    const totalDescuentos = afpAmount + saludAmount + afcWorkerAmount + impuestoUnico;

    // Líquido calculado (sin asignaciones no imponibles)
    const liquidoCalculado = baseImponible - totalDescuentos;

    // Verificar si llegamos al objetivo
    const diferencia = liquidoImponibleObjetivo - liquidoCalculado;

    if (Math.abs(diferencia) <= tolerance) {
      // Encontramos el sueldo base correcto

      // Calcular aportes empleador
      const afcEmployerAmount = Math.round(baseAFC * AFC_EMPLOYER_RATE);
      const sisAmount = Math.round(baseAFP * SIS_RATE);
      const mutualAmount = Math.round(baseImponible * MUTUAL_RATE);
      const totalAportesEmpleador = afcEmployerAmount + sisAmount + mutualAmount;

      // Total Previred
      const totalPrevired = totalDescuentos + totalAportesEmpleador;

      // Costo total empresa
      const costoTotalEmpresa = baseImponible + totalNoImponible + totalAportesEmpleador;

      return {
        sueldoBase: Math.round(sueldoBase),
        gratificacion: Math.round(gratificacion),
        colacionAllowance,
        movilizacionAllowance,
        teleworkAllowance,
        totalHaberes: Math.round(baseImponible + totalNoImponible),

        afpAmount,
        saludAmount,
        afcWorkerAmount,
        impuestoUnico,
        totalDescuentosTrabajador: totalDescuentos,

        liquidoAPagar: Math.round(liquidoCalculado + totalNoImponible),

        afcEmployerAmount,
        sisAmount,
        mutualAmount,
        totalAportesEmpleador,

        totalPrevired,
        costoTotalEmpresa: Math.round(costoTotalEmpresa),

        baseImponible: Math.round(baseImponible),
        rentaTributable: Math.round(rentaTributable),
      };
    }

    // Ajustar sueldo base para la siguiente iteración
    // Si el líquido calculado es menor que el objetivo, aumentamos el sueldo base
    sueldoBase += diferencia * 0.8; // Factor de ajuste
    iterations++;
  }

  // Si no converge, lanzar error
  throw new Error(`No se pudo calcular el sueldo bruto para el líquido objetivo de ${targetNetSalary}`);
}

/**
 * Calcula directamente desde un sueldo bruto (cálculo normal hacia adelante)
 */
export function calculateFromGrossSalary(
  grossSalary: number,
  employee: EmployeeConfig,
  economic: EconomicValues,
  otherBonuses: number = 0
): SalaryResult {
  const { ufValue, utmValue, immValue } = economic;
  const topeAFPSalud = AFP_TOPE_UF * ufValue;
  const topeAFC = AFC_TOPE_UF * ufValue;

  const colacionAllowance = employee.colacionAllowance || 0;
  const movilizacionAllowance = employee.movilizacionAllowance || 0;
  const teleworkAllowance = employee.teleworkAllowance || 0;
  const totalNoImponible = colacionAllowance + movilizacionAllowance + teleworkAllowance;

  const gratificationLimitMonthly = (immValue * GRATIFICATION_TOPE_IMM) / 12;

  let gratificacion = 0;
  if (employee.hasGratification) {
    gratificacion = Math.min(grossSalary * GRATIFICATION_RATE, gratificationLimitMonthly);
  }

  const baseImponible = grossSalary + gratificacion + otherBonuses;

  const baseAFP = Math.min(baseImponible, topeAFPSalud);
  const afpAmount = Math.round(baseAFP * (employee.afpRate / 100));

  const baseSalud = Math.min(baseImponible, topeAFPSalud);
  let saludAmount = Math.round(baseSalud * HEALTH_RATE);

  if (employee.healthType === 'ISAPRE' && employee.isapreUf) {
    const isapreCLP = Math.round(employee.isapreUf * ufValue);
    if (isapreCLP > saludAmount) {
      saludAmount = isapreCLP;
    }
  }

  const baseAFC = Math.min(baseImponible, topeAFC);
  const afcWorkerAmount = Math.round(baseAFC * AFC_WORKER_RATE);

  const rentaTributable = baseImponible - afpAmount - saludAmount - afcWorkerAmount;
  const impuestoUnico = calculateIncomeTax(rentaTributable, utmValue);

  const totalDescuentos = afpAmount + saludAmount + afcWorkerAmount + impuestoUnico;
  const liquidoAPagar = baseImponible - totalDescuentos + totalNoImponible;

  const afcEmployerAmount = Math.round(baseAFC * AFC_EMPLOYER_RATE);
  const sisAmount = Math.round(baseAFP * SIS_RATE);
  const mutualAmount = Math.round(baseImponible * MUTUAL_RATE);
  const totalAportesEmpleador = afcEmployerAmount + sisAmount + mutualAmount;

  const totalPrevired = totalDescuentos + totalAportesEmpleador;
  const costoTotalEmpresa = baseImponible + totalNoImponible + totalAportesEmpleador;

  return {
    sueldoBase: Math.round(grossSalary),
    gratificacion: Math.round(gratificacion),
    colacionAllowance,
    movilizacionAllowance,
    teleworkAllowance,
    totalHaberes: Math.round(baseImponible + totalNoImponible),

    afpAmount,
    saludAmount,
    afcWorkerAmount,
    impuestoUnico,
    totalDescuentosTrabajador: totalDescuentos,

    liquidoAPagar: Math.round(liquidoAPagar),

    afcEmployerAmount,
    sisAmount,
    mutualAmount,
    totalAportesEmpleador,

    totalPrevired,
    costoTotalEmpresa: Math.round(costoTotalEmpresa),

    baseImponible: Math.round(baseImponible),
    rentaTributable: Math.round(rentaTributable),
  };
}
