import { Router } from 'express';
import db from '../database.js';

const router = Router();

// GET - Obtener todos los clientes
router.get('/', (req, res) => {
  try {
    const clients = db.prepare(`
      SELECT id, name, company, email, phone,
             monthly_fee as monthlyFee, original_amount as originalAmount,
             currency, is_active as isActive, billing_schedule as billingSchedule,
             onboarding_date as onboardingDate
      FROM clients ORDER BY created_at DESC
    `).all();

    // Parsear billingSchedule de JSON string a objeto
    const parsed = clients.map((c: any) => ({
      ...c,
      isActive: Boolean(c.isActive),
      billingSchedule: JSON.parse(c.billingSchedule || '{}')
    }));

    res.json(parsed);
  } catch (error) {
    console.error('Error fetching clients:', error);
    res.status(500).json({ error: 'Error al obtener clientes' });
  }
});

// GET - Obtener un cliente por ID
router.get('/:id', (req, res) => {
  try {
    const client = db.prepare(`
      SELECT id, name, company, email, phone,
             monthly_fee as monthlyFee, original_amount as originalAmount,
             currency, is_active as isActive, billing_schedule as billingSchedule,
             onboarding_date as onboardingDate
      FROM clients WHERE id = ?
    `).get(req.params.id) as any;

    if (!client) {
      return res.status(404).json({ error: 'Cliente no encontrado' });
    }

    client.isActive = Boolean(client.isActive);
    client.billingSchedule = JSON.parse(client.billingSchedule || '{}');

    res.json(client);
  } catch (error) {
    console.error('Error fetching client:', error);
    res.status(500).json({ error: 'Error al obtener cliente' });
  }
});

// POST - Crear nuevo cliente
router.post('/', (req, res) => {
  try {
    const { id, name, company, email, phone, monthlyFee, originalAmount, currency, isActive, billingSchedule, onboardingDate } = req.body;

    const stmt = db.prepare(`
      INSERT INTO clients (id, name, company, email, phone, monthly_fee, original_amount, currency, is_active, billing_schedule, onboarding_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      name,
      company,
      email || '',
      phone || '',
      monthlyFee || 0,
      originalAmount || 0,
      currency || 'CLP',
      isActive ? 1 : 0,
      JSON.stringify(billingSchedule || {}),
      onboardingDate || new Date().toISOString().split('T')[0]
    );

    res.status(201).json({ id, message: 'Cliente creado exitosamente' });
  } catch (error) {
    console.error('Error creating client:', error);
    res.status(500).json({ error: 'Error al crear cliente' });
  }
});

// PUT - Actualizar cliente
router.put('/:id', (req, res) => {
  try {
    const { name, company, email, phone, monthlyFee, originalAmount, currency, isActive, billingSchedule, onboardingDate } = req.body;

    const stmt = db.prepare(`
      UPDATE clients SET
        name = ?, company = ?, email = ?, phone = ?,
        monthly_fee = ?, original_amount = ?, currency = ?,
        is_active = ?, billing_schedule = ?, onboarding_date = ?
      WHERE id = ?
    `);

    const result = stmt.run(
      name,
      company,
      email || '',
      phone || '',
      monthlyFee || 0,
      originalAmount || 0,
      currency || 'CLP',
      isActive ? 1 : 0,
      JSON.stringify(billingSchedule || {}),
      onboardingDate,
      req.params.id
    );

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Cliente no encontrado' });
    }

    res.json({ message: 'Cliente actualizado exitosamente' });
  } catch (error) {
    console.error('Error updating client:', error);
    res.status(500).json({ error: 'Error al actualizar cliente' });
  }
});

// DELETE - Eliminar cliente
router.delete('/:id', (req, res) => {
  try {
    const result = db.prepare('DELETE FROM clients WHERE id = ?').run(req.params.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Cliente no encontrado' });
    }

    res.json({ message: 'Cliente eliminado exitosamente' });
  } catch (error) {
    console.error('Error deleting client:', error);
    res.status(500).json({ error: 'Error al eliminar cliente' });
  }
});

export default router;
