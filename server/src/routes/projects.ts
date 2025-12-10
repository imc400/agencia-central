import { Router } from 'express';
import db from '../database.js';

const router = Router();

// GET - Obtener todos los proyectos
router.get('/', (req, res) => {
  try {
    const projects = db.prepare(`
      SELECT id, client_id as clientId, name, service_type as serviceType,
             owner_id as ownerId, status, start_date as startDate, due_date as dueDate, description,
             budget, original_amount as originalAmount, currency, files, payments
      FROM projects ORDER BY created_at DESC
    `).all();

    const parsed = projects.map((p: any) => ({
      ...p,
      files: JSON.parse(p.files || '[]'),
      payments: JSON.parse(p.payments || '[]')
    }));

    res.json(parsed);
  } catch (error) {
    console.error('Error fetching projects:', error);
    res.status(500).json({ error: 'Error al obtener proyectos' });
  }
});

// GET - Obtener proyectos por cliente
router.get('/client/:clientId', (req, res) => {
  try {
    const projects = db.prepare(`
      SELECT id, client_id as clientId, name, service_type as serviceType,
             owner_id as ownerId, status, start_date as startDate, due_date as dueDate, description,
             budget, original_amount as originalAmount, currency, files, payments
      FROM projects WHERE client_id = ? ORDER BY created_at DESC
    `).all(req.params.clientId);

    const parsed = projects.map((p: any) => ({
      ...p,
      files: JSON.parse(p.files || '[]'),
      payments: JSON.parse(p.payments || '[]')
    }));

    res.json(parsed);
  } catch (error) {
    console.error('Error fetching client projects:', error);
    res.status(500).json({ error: 'Error al obtener proyectos del cliente' });
  }
});

// GET - Obtener un proyecto por ID
router.get('/:id', (req, res) => {
  try {
    const project = db.prepare(`
      SELECT id, client_id as clientId, name, service_type as serviceType,
             owner_id as ownerId, status, start_date as startDate, due_date as dueDate, description,
             budget, original_amount as originalAmount, currency, files, payments
      FROM projects WHERE id = ?
    `).get(req.params.id) as any;

    if (!project) {
      return res.status(404).json({ error: 'Proyecto no encontrado' });
    }

    project.files = JSON.parse(project.files || '[]');
    project.payments = JSON.parse(project.payments || '[]');

    res.json(project);
  } catch (error) {
    console.error('Error fetching project:', error);
    res.status(500).json({ error: 'Error al obtener proyecto' });
  }
});

// POST - Crear nuevo proyecto
router.post('/', (req, res) => {
  try {
    const { id, clientId, name, serviceType, ownerId, status, startDate, dueDate, description, budget, originalAmount, currency, files, payments } = req.body;

    const stmt = db.prepare(`
      INSERT INTO projects (id, client_id, name, service_type, owner_id, status, start_date, due_date, description, budget, original_amount, currency, files, payments)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      clientId,
      name,
      serviceType,
      ownerId || null,
      status || 'PLANNING',
      startDate || null,
      dueDate || null,
      description || '',
      budget || 0,
      originalAmount || 0,
      currency || 'CLP',
      JSON.stringify(files || []),
      JSON.stringify(payments || [])
    );

    res.status(201).json({ id, message: 'Proyecto creado exitosamente' });
  } catch (error) {
    console.error('Error creating project:', error);
    res.status(500).json({ error: 'Error al crear proyecto' });
  }
});

// PUT - Actualizar proyecto
router.put('/:id', (req, res) => {
  try {
    const { clientId, name, serviceType, ownerId, status, startDate, dueDate, description, budget, originalAmount, currency, files, payments } = req.body;

    const stmt = db.prepare(`
      UPDATE projects SET
        client_id = ?, name = ?, service_type = ?, owner_id = ?,
        status = ?, start_date = ?, due_date = ?, description = ?, budget = ?,
        original_amount = ?, currency = ?, files = ?, payments = ?
      WHERE id = ?
    `);

    const result = stmt.run(
      clientId,
      name,
      serviceType,
      ownerId || null,
      status,
      startDate || null,
      dueDate || null,
      description || '',
      budget || 0,
      originalAmount || 0,
      currency || 'CLP',
      JSON.stringify(files || []),
      JSON.stringify(payments || []),
      req.params.id
    );

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Proyecto no encontrado' });
    }

    res.json({ message: 'Proyecto actualizado exitosamente' });
  } catch (error) {
    console.error('Error updating project:', error);
    res.status(500).json({ error: 'Error al actualizar proyecto' });
  }
});

// DELETE - Eliminar proyecto
router.delete('/:id', (req, res) => {
  try {
    const result = db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Proyecto no encontrado' });
    }

    res.json({ message: 'Proyecto eliminado exitosamente' });
  } catch (error) {
    console.error('Error deleting project:', error);
    res.status(500).json({ error: 'Error al eliminar proyecto' });
  }
});

export default router;
