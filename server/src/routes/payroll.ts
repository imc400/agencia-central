import { Router } from 'express';
import db from '../database.js';
import { v4 as uuidv4 } from 'uuid';
import { calculateFromNetSalary, calculateFromGrossSalary } from '../utils/salaryCalculator.js';

const router = Router();

// ===================== PAYROLL PERIODS =====================

// GET - Obtener todos los períodos de nómina
router.get('/periods', (req, res) => {
  try {
    const periods = db.prepare(`
      SELECT
        id, year_month as yearMonth,
        uf_value as ufValue, utm_value as utmValue, imm_value as immValue,
        status,
        total_net_salaries as totalNetSalaries,
        total_employer_cost as totalEmployerCost,
        employee_count as employeeCount,
        created_at as createdAt,
        confirmed_at as confirmedAt,
        paid_at as paidAt,
        notes
      FROM payroll_periods
      ORDER BY year_month DESC
    `).all();

    res.json(periods);
  } catch (error) {
    console.error('Error fetching payroll periods:', error);
    res.status(500).json({ error: 'Error al obtener períodos de nómina' });
  }
});

// GET - Obtener un período específico con sus liquidaciones
router.get('/periods/:yearMonth', (req, res) => {
  try {
    const period = db.prepare(`
      SELECT
        id, year_month as yearMonth,
        uf_value as ufValue, utm_value as utmValue, imm_value as immValue,
        status,
        total_net_salaries as totalNetSalaries,
        total_employer_cost as totalEmployerCost,
        employee_count as employeeCount,
        created_at as createdAt,
        confirmed_at as confirmedAt,
        paid_at as paidAt,
        notes
      FROM payroll_periods
      WHERE year_month = ?
    `).get(req.params.yearMonth) as any;

    if (!period) {
      return res.status(404).json({ error: 'Período no encontrado' });
    }

    // Obtener las liquidaciones del período
    const entries = db.prepare(`
      SELECT
        id, payroll_period_id as payrollPeriodId, employee_id as employeeId,
        employee_name as employeeName, employee_rut as employeeRut, position,
        agreed_net_salary as agreedNetSalary,
        gross_salary as grossSalary, gratification,
        colacion_allowance as colacionAllowance,
        movilizacion_allowance as movilizacionAllowance,
        telework_allowance as teleworkAllowance,
        other_bonuses as otherBonuses,
        total_haberes as totalHaberes,
        afp_type as afpType, afp_amount as afpAmount,
        health_type as healthType, health_amount as healthAmount,
        afc_worker_amount as afcWorkerAmount, income_tax as incomeTax,
        other_deductions as otherDeductions, total_descuentos as totalDescuentos,
        net_salary as netSalary,
        afc_employer_amount as afcEmployerAmount, mutual_amount as mutualAmount,
        sis_amount as sisAmount, total_employer_cost as totalEmployerCost,
        taxable_income as taxableIncome, days_worked as daysWorked,
        total_previred as totalPrevired,
        notes
      FROM payroll_entries
      WHERE payroll_period_id = ?
      ORDER BY employee_name ASC
    `).all(period.id);

    res.json({ ...period, entries });
  } catch (error) {
    console.error('Error fetching payroll period:', error);
    res.status(500).json({ error: 'Error al obtener período de nómina' });
  }
});

// POST - Crear nuevo período de nómina (genera liquidaciones automáticamente)
router.post('/periods', (req, res) => {
  try {
    const { yearMonth, ufValue, utmValue, immValue, notes } = req.body;

    // Verificar que no exista un período para este mes
    const existing = db.prepare('SELECT id FROM payroll_periods WHERE year_month = ?').get(yearMonth);
    if (existing) {
      return res.status(400).json({ error: 'Ya existe un período de nómina para este mes' });
    }

    const periodId = `pp_${uuidv4().slice(0, 8)}`;

    // Obtener empleados activos con líquido pactado
    const employees = db.prepare(`
      SELECT id, rut, name, position, department,
             agreed_net_salary as agreedNetSalary,
             gross_salary as grossSalary,
             afp_type as afpType, afp_rate as afpRate,
             health_type as healthType, isapre_name as isapreName, isapre_uf as isapreUf,
             has_gratification as hasGratification,
             colacion_allowance as colacionAllowance,
             movilizacion_allowance as movilizacionAllowance,
             telework_allowance as teleworkAllowance
      FROM employees WHERE is_active = 1
    `).all() as any[];

    if (employees.length === 0) {
      return res.status(400).json({ error: 'No hay empleados activos para generar nómina' });
    }

    const economic = { ufValue, utmValue, immValue };
    let totalNetSalaries = 0;
    let totalEmployerCost = 0;
    const entries: any[] = [];

    for (const emp of employees) {
      const employeeConfig = {
        afpRate: emp.afpRate,
        healthType: emp.healthType as 'FONASA' | 'ISAPRE',
        isapreUf: emp.isapreUf || 0,
        hasGratification: Boolean(emp.hasGratification),
        colacionAllowance: emp.colacionAllowance || 0,
        movilizacionAllowance: emp.movilizacionAllowance || 0,
        teleworkAllowance: emp.teleworkAllowance || 0,
      };

      let calc;

      // Si tiene líquido pactado, calcular desde ahí (cálculo inverso)
      // Si no, usar el sueldo bruto tradicional
      if (emp.agreedNetSalary && emp.agreedNetSalary > 0) {
        calc = calculateFromNetSalary(emp.agreedNetSalary, employeeConfig, economic);
      } else if (emp.grossSalary && emp.grossSalary > 0) {
        calc = calculateFromGrossSalary(emp.grossSalary, employeeConfig, economic);
      } else {
        console.warn(`Empleado ${emp.name} no tiene sueldo configurado`);
        continue;
      }

      const entry = {
        id: `pe_${uuidv4().slice(0, 8)}`,
        payrollPeriodId: periodId,
        employeeId: emp.id,
        employeeName: emp.name,
        employeeRut: emp.rut,
        position: emp.position,
        agreedNetSalary: emp.agreedNetSalary || 0,
        grossSalary: calc.sueldoBase,
        gratification: calc.gratificacion,
        colacionAllowance: calc.colacionAllowance,
        movilizacionAllowance: calc.movilizacionAllowance,
        teleworkAllowance: calc.teleworkAllowance,
        otherBonuses: 0,
        totalHaberes: calc.totalHaberes,
        afpType: emp.afpType,
        afpAmount: calc.afpAmount,
        healthType: emp.healthType,
        healthAmount: calc.saludAmount,
        afcWorkerAmount: calc.afcWorkerAmount,
        incomeTax: calc.impuestoUnico,
        otherDeductions: 0,
        totalDescuentos: calc.totalDescuentosTrabajador,
        netSalary: calc.liquidoAPagar,
        afcEmployerAmount: calc.afcEmployerAmount,
        mutualAmount: calc.mutualAmount,
        sisAmount: calc.sisAmount,
        totalEmployerCost: calc.costoTotalEmpresa,
        totalPrevired: calc.totalPrevired,
        taxableIncome: calc.rentaTributable,
        daysWorked: 30
      };

      entries.push(entry);
      totalNetSalaries += calc.liquidoAPagar;
      totalEmployerCost += calc.costoTotalEmpresa;
    }

    // Insertar período
    db.prepare(`
      INSERT INTO payroll_periods (
        id, year_month, uf_value, utm_value, imm_value, status,
        total_net_salaries, total_employer_cost, employee_count, notes
      ) VALUES (?, ?, ?, ?, ?, 'DRAFT', ?, ?, ?, ?)
    `).run(
      periodId, yearMonth, ufValue, utmValue, immValue,
      totalNetSalaries, totalEmployerCost, entries.length, notes || null
    );

    // Insertar liquidaciones
    const insertEntry = db.prepare(`
      INSERT INTO payroll_entries (
        id, payroll_period_id, employee_id, employee_name, employee_rut, position,
        agreed_net_salary, gross_salary, gratification,
        colacion_allowance, movilizacion_allowance, telework_allowance,
        other_bonuses, total_haberes,
        afp_type, afp_amount, health_type, health_amount, afc_worker_amount,
        income_tax, other_deductions, total_descuentos,
        net_salary,
        afc_employer_amount, mutual_amount, sis_amount, total_employer_cost,
        total_previred, taxable_income, days_worked, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const entry of entries) {
      insertEntry.run(
        entry.id, entry.payrollPeriodId, entry.employeeId, entry.employeeName, entry.employeeRut, entry.position,
        entry.agreedNetSalary, entry.grossSalary, entry.gratification,
        entry.colacionAllowance, entry.movilizacionAllowance, entry.teleworkAllowance,
        entry.otherBonuses, entry.totalHaberes,
        entry.afpType, entry.afpAmount, entry.healthType, entry.healthAmount, entry.afcWorkerAmount,
        entry.incomeTax, entry.otherDeductions, entry.totalDescuentos,
        entry.netSalary,
        entry.afcEmployerAmount, entry.mutualAmount, entry.sisAmount, entry.totalEmployerCost,
        entry.totalPrevired, entry.taxableIncome, entry.daysWorked, null
      );
    }

    res.status(201).json({
      id: periodId,
      yearMonth,
      totalNetSalaries,
      totalEmployerCost,
      employeeCount: entries.length,
      entries
    });
  } catch (error: any) {
    console.error('Error creating payroll period:', error);
    res.status(500).json({ error: 'Error al crear período de nómina: ' + error.message });
  }
});

// PUT - Actualizar estado del período
router.put('/periods/:id/status', (req, res) => {
  try {
    const { status } = req.body;

    if (!['DRAFT', 'CONFIRMED', 'PAID'].includes(status)) {
      return res.status(400).json({ error: 'Estado inválido' });
    }

    const updates: any = { status };
    if (status === 'CONFIRMED') updates.confirmedAt = new Date().toISOString();
    if (status === 'PAID') updates.paidAt = new Date().toISOString();

    let sql = 'UPDATE payroll_periods SET status = ?';
    const params: any[] = [status];

    if (updates.confirmedAt) {
      sql += ', confirmed_at = ?';
      params.push(updates.confirmedAt);
    }
    if (updates.paidAt) {
      sql += ', paid_at = ?';
      params.push(updates.paidAt);
    }

    sql += ' WHERE id = ?';
    params.push(req.params.id);

    const result = db.prepare(sql).run(...params);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Período no encontrado' });
    }

    res.json({ message: 'Estado actualizado exitosamente' });
  } catch (error) {
    console.error('Error updating payroll status:', error);
    res.status(500).json({ error: 'Error al actualizar estado' });
  }
});

// DELETE - Eliminar período (solo si está en DRAFT)
router.delete('/periods/:id', (req, res) => {
  try {
    const period = db.prepare('SELECT status FROM payroll_periods WHERE id = ?').get(req.params.id) as any;

    if (!period) {
      return res.status(404).json({ error: 'Período no encontrado' });
    }

    if (period.status !== 'DRAFT') {
      return res.status(400).json({ error: 'Solo se pueden eliminar períodos en estado borrador' });
    }

    // Las entries se eliminan automáticamente por CASCADE
    db.prepare('DELETE FROM payroll_periods WHERE id = ?').run(req.params.id);

    res.json({ message: 'Período eliminado exitosamente' });
  } catch (error) {
    console.error('Error deleting payroll period:', error);
    res.status(500).json({ error: 'Error al eliminar período' });
  }
});

// ===================== PAYROLL ENTRIES =====================

// PUT - Actualizar una liquidación individual (agregar bonos del mes)
router.put('/entries/:id', (req, res) => {
  try {
    // Verificar que el período esté en DRAFT
    const entryInfo = db.prepare(`
      SELECT pe.payroll_period_id, pp.status, pp.uf_value, pp.utm_value, pp.imm_value
      FROM payroll_entries pe
      JOIN payroll_periods pp ON pe.payroll_period_id = pp.id
      WHERE pe.id = ?
    `).get(req.params.id) as any;

    if (!entryInfo) {
      return res.status(404).json({ error: 'Liquidación no encontrada' });
    }

    if (entryInfo.status !== 'DRAFT') {
      return res.status(400).json({ error: 'Solo se pueden modificar liquidaciones de períodos en borrador' });
    }

    const { otherBonuses, otherDeductions, daysWorked, notes } = req.body;

    // Obtener datos actuales
    const currentEntry = db.prepare(`SELECT * FROM payroll_entries WHERE id = ?`).get(req.params.id) as any;

    // Obtener datos del empleado
    const employee = db.prepare(`
      SELECT afp_rate as afpRate, health_type as healthType, isapre_uf as isapreUf,
             has_gratification as hasGratification,
             colacion_allowance as colacionAllowance,
             movilizacion_allowance as movilizacionAllowance,
             telework_allowance as teleworkAllowance
      FROM employees WHERE id = ?
    `).get(currentEntry.employee_id) as any;

    const newOtherBonuses = otherBonuses ?? currentEntry.other_bonuses;
    const newOtherDeductions = otherDeductions ?? currentEntry.other_deductions;

    const economic = {
      ufValue: entryInfo.uf_value,
      utmValue: entryInfo.utm_value,
      immValue: entryInfo.imm_value
    };

    const employeeConfig = {
      afpRate: employee.afpRate,
      healthType: employee.healthType as 'FONASA' | 'ISAPRE',
      isapreUf: employee.isapreUf || 0,
      hasGratification: Boolean(employee.hasGratification),
      colacionAllowance: employee.colacionAllowance || 0,
      movilizacionAllowance: employee.movilizacionAllowance || 0,
      teleworkAllowance: employee.teleworkAllowance || 0,
    };

    // Recalcular con el bono adicional
    let calc;
    if (currentEntry.agreed_net_salary && currentEntry.agreed_net_salary > 0) {
      // Si tiene líquido pactado, recalcular desde ahí + el bono
      calc = calculateFromNetSalary(
        currentEntry.agreed_net_salary + newOtherBonuses,
        employeeConfig,
        economic
      );
    } else {
      // Usar el sueldo bruto + bono
      calc = calculateFromGrossSalary(
        currentEntry.gross_salary,
        employeeConfig,
        economic,
        newOtherBonuses
      );
    }

    // Aplicar deducciones adicionales
    const netSalaryFinal = calc.liquidoAPagar - newOtherDeductions;
    const totalDescuentosFinal = calc.totalDescuentosTrabajador + newOtherDeductions;

    db.prepare(`
      UPDATE payroll_entries SET
        other_bonuses = ?,
        gross_salary = ?,
        gratification = ?,
        total_haberes = ?,
        afp_amount = ?,
        health_amount = ?,
        afc_worker_amount = ?,
        income_tax = ?,
        other_deductions = ?,
        total_descuentos = ?,
        net_salary = ?,
        afc_employer_amount = ?,
        mutual_amount = ?,
        sis_amount = ?,
        total_employer_cost = ?,
        total_previred = ?,
        taxable_income = ?,
        days_worked = ?,
        notes = ?
      WHERE id = ?
    `).run(
      newOtherBonuses,
      calc.sueldoBase,
      calc.gratificacion,
      calc.totalHaberes,
      calc.afpAmount,
      calc.saludAmount,
      calc.afcWorkerAmount,
      calc.impuestoUnico,
      newOtherDeductions,
      totalDescuentosFinal,
      netSalaryFinal,
      calc.afcEmployerAmount,
      calc.mutualAmount,
      calc.sisAmount,
      calc.costoTotalEmpresa,
      calc.totalPrevired,
      calc.rentaTributable,
      daysWorked ?? currentEntry.days_worked,
      notes ?? currentEntry.notes,
      req.params.id
    );

    // Recalcular totales del período
    const periodTotals = db.prepare(`
      SELECT SUM(net_salary) as totalNet, SUM(total_employer_cost) as totalEmployer
      FROM payroll_entries WHERE payroll_period_id = ?
    `).get(entryInfo.payroll_period_id) as any;

    db.prepare(`
      UPDATE payroll_periods SET
        total_net_salaries = ?, total_employer_cost = ?
      WHERE id = ?
    `).run(periodTotals.totalNet, periodTotals.totalEmployer, entryInfo.payroll_period_id);

    res.json({
      message: 'Liquidación actualizada exitosamente',
      netSalary: netSalaryFinal,
      totalPrevired: calc.totalPrevired,
      totalEmployerCost: calc.costoTotalEmpresa
    });
  } catch (error: any) {
    console.error('Error updating payroll entry:', error);
    res.status(500).json({ error: 'Error al actualizar liquidación: ' + error.message });
  }
});

// GET - Obtener resumen de nómina para reporte financiero
router.get('/summary/:yearMonth', (req, res) => {
  try {
    const period = db.prepare(`
      SELECT
        total_net_salaries as totalNetSalaries,
        total_employer_cost as totalEmployerCost,
        employee_count as employeeCount,
        status
      FROM payroll_periods
      WHERE year_month = ?
    `).get(req.params.yearMonth) as any;

    if (!period) {
      return res.json({
        yearMonth: req.params.yearMonth,
        totalNetSalaries: 0,
        totalEmployerCost: 0,
        employeeCount: 0,
        status: null,
        exists: false
      });
    }

    res.json({
      yearMonth: req.params.yearMonth,
      ...period,
      exists: true
    });
  } catch (error) {
    console.error('Error fetching payroll summary:', error);
    res.status(500).json({ error: 'Error al obtener resumen de nómina' });
  }
});

export default router;
