import { Router } from 'express';
import db from '../database.js';

const router = Router();

// GET - Obtener todos los leads
router.get('/', (req, res) => {
  try {
    const leads = db.prepare(`
      SELECT id, company_name as companyName, contact_name as contactName,
             email, service_interest as serviceInterest, estimated_value as estimatedValue,
             original_amount as originalAmount, currency, client_id as clientId,
             status, requirements, files, created_at as createdAt
      FROM leads ORDER BY created_at DESC
    `).all();

    const parsed = leads.map((l: any) => ({
      ...l,
      originalAmount: l.originalAmount || l.estimatedValue || 0,
      currency: l.currency || 'CLP',
      files: JSON.parse(l.files || '[]')
    }));

    res.json(parsed);
  } catch (error) {
    console.error('Error fetching leads:', error);
    res.status(500).json({ error: 'Error al obtener leads' });
  }
});

// GET - Obtener un lead por ID
router.get('/:id', (req, res) => {
  try {
    const lead = db.prepare(`
      SELECT id, company_name as companyName, contact_name as contactName,
             email, service_interest as serviceInterest, estimated_value as estimatedValue,
             original_amount as originalAmount, currency, client_id as clientId,
             status, requirements, files, created_at as createdAt
      FROM leads WHERE id = ?
    `).get(req.params.id) as any;

    if (!lead) {
      return res.status(404).json({ error: 'Lead no encontrado' });
    }

    lead.originalAmount = lead.originalAmount || lead.estimatedValue || 0;
    lead.currency = lead.currency || 'CLP';
    lead.files = JSON.parse(lead.files || '[]');

    res.json(lead);
  } catch (error) {
    console.error('Error fetching lead:', error);
    res.status(500).json({ error: 'Error al obtener lead' });
  }
});

// POST - Crear nuevo lead
router.post('/', (req, res) => {
  try {
    const { id, companyName, contactName, email, serviceInterest, estimatedValue, originalAmount, currency, clientId, status, requirements, files, createdAt } = req.body;

    const stmt = db.prepare(`
      INSERT INTO leads (id, company_name, contact_name, email, service_interest, estimated_value, original_amount, currency, client_id, status, requirements, files, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      companyName,
      contactName,
      email || '',
      serviceInterest,
      estimatedValue || 0,
      originalAmount || estimatedValue || 0,
      currency || 'CLP',
      clientId || null,
      status || 'NEW',
      requirements || '',
      JSON.stringify(files || []),
      createdAt || new Date().toISOString()
    );

    res.status(201).json({ id, message: 'Lead creado exitosamente' });
  } catch (error) {
    console.error('Error creating lead:', error);
    res.status(500).json({ error: 'Error al crear lead' });
  }
});

// PUT - Actualizar lead
router.put('/:id', (req, res) => {
  try {
    const { companyName, contactName, email, serviceInterest, estimatedValue, originalAmount, currency, clientId, status, requirements, files } = req.body;

    const stmt = db.prepare(`
      UPDATE leads SET
        company_name = ?, contact_name = ?, email = ?,
        service_interest = ?, estimated_value = ?, original_amount = ?,
        currency = ?, client_id = ?, status = ?,
        requirements = ?, files = ?
      WHERE id = ?
    `);

    const result = stmt.run(
      companyName,
      contactName,
      email || '',
      serviceInterest,
      estimatedValue || 0,
      originalAmount || estimatedValue || 0,
      currency || 'CLP',
      clientId || null,
      status,
      requirements || '',
      JSON.stringify(files || []),
      req.params.id
    );

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Lead no encontrado' });
    }

    res.json({ message: 'Lead actualizado exitosamente' });
  } catch (error) {
    console.error('Error updating lead:', error);
    res.status(500).json({ error: 'Error al actualizar lead' });
  }
});

// DELETE - Eliminar lead
router.delete('/:id', (req, res) => {
  try {
    const result = db.prepare('DELETE FROM leads WHERE id = ?').run(req.params.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Lead no encontrado' });
    }

    res.json({ message: 'Lead eliminado exitosamente' });
  } catch (error) {
    console.error('Error deleting lead:', error);
    res.status(500).json({ error: 'Error al eliminar lead' });
  }
});

export default router;
