import { Router } from 'express';
import db from '../database.js';

const router = Router();

// GET - Obtener todos los gastos (con filtros opcionales)
router.get('/', (req, res) => {
  try {
    const { category, type, month } = req.query;

    let query = `
      SELECT id, name, description, amount, original_amount as originalAmount, currency,
             category, subcategory, expense_type as expenseType,
             expense_date as expenseDate,
             is_recurring as isRecurring, recurrence_day as recurrenceDay,
             start_date as startDate, end_date as endDate,
             provider, invoice_number as invoiceNumber
      FROM expenses WHERE 1=1
    `;
    const params: any[] = [];

    if (category) {
      query += ' AND category = ?';
      params.push(category);
    }

    if (type) {
      query += ' AND expense_type = ?';
      params.push(type);
    }

    if (month) {
      // Filtrar por mes específico (YYYY-MM)
      query += " AND strftime('%Y-%m', expense_date) = ?";
      params.push(month);
    }

    query += ' ORDER BY expense_date DESC';

    const expenses = db.prepare(query).all(...params);

    const parsed = expenses.map((e: any) => ({
      ...e,
      isRecurring: Boolean(e.isRecurring)
    }));

    res.json(parsed);
  } catch (error) {
    console.error('Error fetching expenses:', error);
    res.status(500).json({ error: 'Error al obtener gastos' });
  }
});

// GET - Obtener gastos de un mes específico (incluyendo recurrentes)
router.get('/month/:yearMonth', (req, res) => {
  try {
    const { yearMonth } = req.params; // Formato: YYYY-MM
    const [year, month] = yearMonth.split('-').map(Number);

    // Gastos puntuales del mes
    const variableExpenses = db.prepare(`
      SELECT id, name, description, amount, original_amount as originalAmount, currency,
             category, subcategory, expense_type as expenseType,
             expense_date as expenseDate,
             is_recurring as isRecurring, recurrence_day as recurrenceDay,
             start_date as startDate, end_date as endDate,
             provider, invoice_number as invoiceNumber
      FROM expenses
      WHERE strftime('%Y-%m', expense_date) = ?
        AND (is_recurring = 0 OR is_recurring IS NULL)
      ORDER BY expense_date DESC
    `).all(yearMonth);

    // Gastos recurrentes activos para ese mes
    const recurringExpenses = db.prepare(`
      SELECT id, name, description, amount, original_amount as originalAmount, currency,
             category, subcategory, expense_type as expenseType,
             expense_date as expenseDate,
             is_recurring as isRecurring, recurrence_day as recurrenceDay,
             start_date as startDate, end_date as endDate,
             provider, invoice_number as invoiceNumber
      FROM expenses
      WHERE is_recurring = 1
        AND (start_date IS NULL OR start_date <= ?)
        AND (end_date IS NULL OR end_date >= ?)
      ORDER BY name ASC
    `).all(`${yearMonth}-28`, `${yearMonth}-01`);

    const allExpenses = [
      ...variableExpenses.map((e: any) => ({ ...e, isRecurring: false })),
      ...recurringExpenses.map((e: any) => ({ ...e, isRecurring: true }))
    ];

    // Calcular totales
    const totals = {
      fixed: recurringExpenses.reduce((sum: number, e: any) => sum + e.amount, 0),
      variable: variableExpenses.reduce((sum: number, e: any) => sum + e.amount, 0),
      total: allExpenses.reduce((sum: number, e: any) => sum + e.amount, 0)
    };

    res.json({ expenses: allExpenses, totals });
  } catch (error) {
    console.error('Error fetching month expenses:', error);
    res.status(500).json({ error: 'Error al obtener gastos del mes' });
  }
});

// GET - Obtener solo gastos recurrentes (fijos)
router.get('/recurring/list', (req, res) => {
  try {
    const expenses = db.prepare(`
      SELECT id, name, description, amount, original_amount as originalAmount, currency,
             category, subcategory, expense_type as expenseType,
             expense_date as expenseDate,
             is_recurring as isRecurring, recurrence_day as recurrenceDay,
             start_date as startDate, end_date as endDate,
             provider, invoice_number as invoiceNumber
      FROM expenses
      WHERE is_recurring = 1
      ORDER BY name ASC
    `).all();

    const parsed = expenses.map((e: any) => ({
      ...e,
      isRecurring: true
    }));

    res.json(parsed);
  } catch (error) {
    console.error('Error fetching recurring expenses:', error);
    res.status(500).json({ error: 'Error al obtener gastos recurrentes' });
  }
});

// GET - Obtener un gasto por ID
router.get('/:id', (req, res) => {
  try {
    const expense = db.prepare(`
      SELECT id, name, description, amount, original_amount as originalAmount, currency,
             category, subcategory, expense_type as expenseType,
             expense_date as expenseDate,
             is_recurring as isRecurring, recurrence_day as recurrenceDay,
             start_date as startDate, end_date as endDate,
             provider, invoice_number as invoiceNumber
      FROM expenses WHERE id = ?
    `).get(req.params.id) as any;

    if (!expense) {
      return res.status(404).json({ error: 'Gasto no encontrado' });
    }

    expense.isRecurring = Boolean(expense.isRecurring);

    res.json(expense);
  } catch (error) {
    console.error('Error fetching expense:', error);
    res.status(500).json({ error: 'Error al obtener gasto' });
  }
});

// POST - Crear nuevo gasto
router.post('/', (req, res) => {
  try {
    const {
      id, name, description, amount, originalAmount, currency,
      category, subcategory, expenseType,
      expenseDate,
      isRecurring, recurrenceDay, startDate, endDate,
      provider, invoiceNumber
    } = req.body;

    const stmt = db.prepare(`
      INSERT INTO expenses (
        id, name, description, amount, original_amount, currency,
        category, subcategory, expense_type,
        expense_date,
        is_recurring, recurrence_day, start_date, end_date,
        provider, invoice_number
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      name,
      description || null,
      amount,
      originalAmount,
      currency || 'CLP',
      category,
      subcategory || null,
      expenseType,
      expenseDate,
      isRecurring ? 1 : 0,
      recurrenceDay || null,
      startDate || null,
      endDate || null,
      provider || null,
      invoiceNumber || null
    );

    res.status(201).json({ id, message: 'Gasto creado exitosamente' });
  } catch (error) {
    console.error('Error creating expense:', error);
    res.status(500).json({ error: 'Error al crear gasto' });
  }
});

// PUT - Actualizar gasto
router.put('/:id', (req, res) => {
  try {
    const {
      name, description, amount, originalAmount, currency,
      category, subcategory, expenseType,
      expenseDate,
      isRecurring, recurrenceDay, startDate, endDate,
      provider, invoiceNumber
    } = req.body;

    const stmt = db.prepare(`
      UPDATE expenses SET
        name = ?, description = ?, amount = ?, original_amount = ?, currency = ?,
        category = ?, subcategory = ?, expense_type = ?,
        expense_date = ?,
        is_recurring = ?, recurrence_day = ?, start_date = ?, end_date = ?,
        provider = ?, invoice_number = ?
      WHERE id = ?
    `);

    const result = stmt.run(
      name,
      description || null,
      amount,
      originalAmount,
      currency || 'CLP',
      category,
      subcategory || null,
      expenseType,
      expenseDate,
      isRecurring ? 1 : 0,
      recurrenceDay || null,
      startDate || null,
      endDate || null,
      provider || null,
      invoiceNumber || null,
      req.params.id
    );

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Gasto no encontrado' });
    }

    res.json({ message: 'Gasto actualizado exitosamente' });
  } catch (error) {
    console.error('Error updating expense:', error);
    res.status(500).json({ error: 'Error al actualizar gasto' });
  }
});

// DELETE - Eliminar gasto
router.delete('/:id', (req, res) => {
  try {
    const result = db.prepare('DELETE FROM expenses WHERE id = ?').run(req.params.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Gasto no encontrado' });
    }

    res.json({ message: 'Gasto eliminado exitosamente' });
  } catch (error) {
    console.error('Error deleting expense:', error);
    res.status(500).json({ error: 'Error al eliminar gasto' });
  }
});

// GET - Categorías de gastos
router.get('/categories/list', (req, res) => {
  try {
    const categories = db.prepare(`
      SELECT id, name, icon, color, is_active as isActive
      FROM expense_categories WHERE is_active = 1
      ORDER BY name ASC
    `).all();

    res.json(categories);
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ error: 'Error al obtener categorías' });
  }
});

export default router;
