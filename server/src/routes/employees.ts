import { Router } from 'express';
import db from '../database.js';

const router = Router();

// Campos comunes para SELECT
const SELECT_FIELDS = `
  id, rut, name, email, phone, position, department,
  hire_date as hireDate, termination_date as terminationDate, is_active as isActive,
  contract_type as contractType,
  agreed_net_salary as agreedNetSalary,
  gross_salary as grossSalary,
  honorarios_bruto as honorariosBruto,
  retencion_honorarios as retencionHonorarios,
  afp_type as afpType, afp_rate as afpRate,
  health_type as healthType, isapre_name as isapreName, isapre_uf as isapreUf, health_rate as healthRate,
  afc_worker_rate as afcWorkerRate, afc_employer_rate as afcEmployerRate,
  mutual_rate as mutualRate,
  has_gratification as hasGratification,
  colacion_allowance as colpiAllowance,
  movilizacion_allowance as movilizacionAllowance,
  telework_allowance as teleworkAllowance,
  avatar, notes
`;

// Parsear empleado para respuesta
const parseEmployee = (e: any) => ({
  ...e,
  contractType: e.contractType || 'EMPLEADO',
  isActive: Boolean(e.isActive),
  hasGratification: Boolean(e.hasGratification)
});

// GET - Obtener todos los empleados
router.get('/', (req, res) => {
  try {
    const employees = db.prepare(`
      SELECT ${SELECT_FIELDS}
      FROM employees ORDER BY name ASC
    `).all();

    res.json(employees.map(parseEmployee));
  } catch (error) {
    console.error('Error fetching employees:', error);
    res.status(500).json({ error: 'Error al obtener empleados' });
  }
});

// GET - Obtener un empleado por ID
router.get('/:id', (req, res) => {
  try {
    const employee = db.prepare(`
      SELECT ${SELECT_FIELDS}
      FROM employees WHERE id = ?
    `).get(req.params.id) as any;

    if (!employee) {
      return res.status(404).json({ error: 'Empleado no encontrado' });
    }

    res.json(parseEmployee(employee));
  } catch (error) {
    console.error('Error fetching employee:', error);
    res.status(500).json({ error: 'Error al obtener empleado' });
  }
});

// POST - Crear nuevo empleado
router.post('/', (req, res) => {
  try {
    const {
      id, rut, name, email, phone, position, department,
      hireDate, terminationDate, isActive,
      contractType,
      agreedNetSalary,
      grossSalary,
      honorariosBruto,
      retencionHonorarios,
      afpType, afpRate,
      healthType, isapreName, isapreUf, healthRate,
      afcWorkerRate, afcEmployerRate,
      mutualRate,
      hasGratification, colpiAllowance, movilizacionAllowance, teleworkAllowance,
      avatar, notes
    } = req.body;

    const stmt = db.prepare(`
      INSERT INTO employees (
        id, rut, name, email, phone, position, department,
        hire_date, termination_date, is_active,
        contract_type,
        agreed_net_salary, gross_salary,
        honorarios_bruto, retencion_honorarios,
        afp_type, afp_rate,
        health_type, isapre_name, isapre_uf, health_rate,
        afc_worker_rate, afc_employer_rate,
        mutual_rate,
        has_gratification, colacion_allowance, movilizacion_allowance, telework_allowance,
        avatar, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      rut,
      name,
      email || null,
      phone || null,
      position,
      department || null,
      hireDate,
      terminationDate || null,
      isActive ? 1 : 0,
      contractType || 'EMPLEADO',
      agreedNetSalary || 0,
      grossSalary || 0,
      honorariosBruto || 0,
      retencionHonorarios || 0,
      afpType || null,
      afpRate || null,
      healthType || null,
      isapreName || null,
      isapreUf || 0,
      healthRate || 0.07,
      afcWorkerRate || 0.006,
      afcEmployerRate || 0.024,
      mutualRate || 0.0093,
      hasGratification ? 1 : 0,
      colpiAllowance || 0,
      movilizacionAllowance || 0,
      teleworkAllowance || 0,
      avatar || null,
      notes || null
    );

    res.status(201).json({ id, message: 'Empleado creado exitosamente' });
  } catch (error: any) {
    console.error('Error creating employee:', error);
    if (error.message?.includes('UNIQUE constraint failed')) {
      return res.status(400).json({ error: 'Ya existe un empleado con ese RUT' });
    }
    res.status(500).json({ error: 'Error al crear empleado' });
  }
});

// PUT - Actualizar empleado
router.put('/:id', (req, res) => {
  try {
    const {
      rut, name, email, phone, position, department,
      hireDate, terminationDate, isActive,
      contractType,
      agreedNetSalary,
      grossSalary,
      honorariosBruto,
      retencionHonorarios,
      afpType, afpRate,
      healthType, isapreName, isapreUf, healthRate,
      afcWorkerRate, afcEmployerRate,
      mutualRate,
      hasGratification, colpiAllowance, movilizacionAllowance, teleworkAllowance,
      avatar, notes
    } = req.body;

    const stmt = db.prepare(`
      UPDATE employees SET
        rut = ?, name = ?, email = ?, phone = ?, position = ?, department = ?,
        hire_date = ?, termination_date = ?, is_active = ?,
        contract_type = ?,
        agreed_net_salary = ?, gross_salary = ?,
        honorarios_bruto = ?, retencion_honorarios = ?,
        afp_type = ?, afp_rate = ?,
        health_type = ?, isapre_name = ?, isapre_uf = ?, health_rate = ?,
        afc_worker_rate = ?, afc_employer_rate = ?,
        mutual_rate = ?,
        has_gratification = ?, colacion_allowance = ?, movilizacion_allowance = ?, telework_allowance = ?,
        avatar = ?, notes = ?
      WHERE id = ?
    `);

    const result = stmt.run(
      rut,
      name,
      email || null,
      phone || null,
      position,
      department || null,
      hireDate,
      terminationDate || null,
      isActive ? 1 : 0,
      contractType || 'EMPLEADO',
      agreedNetSalary || 0,
      grossSalary || 0,
      honorariosBruto || 0,
      retencionHonorarios || 0,
      afpType || null,
      afpRate || null,
      healthType || null,
      isapreName || null,
      isapreUf || 0,
      healthRate || 0.07,
      afcWorkerRate || 0.006,
      afcEmployerRate || 0.024,
      mutualRate || 0.0093,
      hasGratification ? 1 : 0,
      colpiAllowance || 0,
      movilizacionAllowance || 0,
      teleworkAllowance || 0,
      avatar || null,
      notes || null,
      req.params.id
    );

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Empleado no encontrado' });
    }

    res.json({ message: 'Empleado actualizado exitosamente' });
  } catch (error: any) {
    console.error('Error updating employee:', error);
    if (error.message?.includes('UNIQUE constraint failed')) {
      return res.status(400).json({ error: 'Ya existe otro empleado con ese RUT' });
    }
    res.status(500).json({ error: 'Error al actualizar empleado' });
  }
});

// DELETE - Eliminar empleado
router.delete('/:id', (req, res) => {
  try {
    const result = db.prepare('DELETE FROM employees WHERE id = ?').run(req.params.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Empleado no encontrado' });
    }

    res.json({ message: 'Empleado eliminado exitosamente' });
  } catch (error) {
    console.error('Error deleting employee:', error);
    res.status(500).json({ error: 'Error al eliminar empleado' });
  }
});

// GET - Obtener solo empleados activos
router.get('/active/list', (req, res) => {
  try {
    const employees = db.prepare(`
      SELECT ${SELECT_FIELDS}
      FROM employees WHERE is_active = 1 ORDER BY name ASC
    `).all();

    res.json(employees.map(parseEmployee));
  } catch (error) {
    console.error('Error fetching active employees:', error);
    res.status(500).json({ error: 'Error al obtener empleados activos' });
  }
});

export default router;
