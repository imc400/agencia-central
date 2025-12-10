import { Router } from 'express';
import db from '../database.js';

const router = Router();

// GET - Obtener todos los miembros del equipo
router.get('/', (req, res) => {
  try {
    const team = db.prepare(`
      SELECT id, name, role, avatar
      FROM team_members ORDER BY name
    `).all();

    res.json(team);
  } catch (error) {
    console.error('Error fetching team:', error);
    res.status(500).json({ error: 'Error al obtener equipo' });
  }
});

// GET - Obtener un miembro por ID
router.get('/:id', (req, res) => {
  try {
    const member = db.prepare(`
      SELECT id, name, role, avatar
      FROM team_members WHERE id = ?
    `).get(req.params.id);

    if (!member) {
      return res.status(404).json({ error: 'Miembro no encontrado' });
    }

    res.json(member);
  } catch (error) {
    console.error('Error fetching team member:', error);
    res.status(500).json({ error: 'Error al obtener miembro' });
  }
});

// POST - Crear nuevo miembro
router.post('/', (req, res) => {
  try {
    const { id, name, role, avatar } = req.body;

    const stmt = db.prepare(`
      INSERT INTO team_members (id, name, role, avatar)
      VALUES (?, ?, ?, ?)
    `);

    stmt.run(id, name, role, avatar || '');

    res.status(201).json({ id, message: 'Miembro creado exitosamente' });
  } catch (error) {
    console.error('Error creating team member:', error);
    res.status(500).json({ error: 'Error al crear miembro' });
  }
});

// PUT - Actualizar miembro
router.put('/:id', (req, res) => {
  try {
    const { name, role, avatar } = req.body;

    const stmt = db.prepare(`
      UPDATE team_members SET name = ?, role = ?, avatar = ?
      WHERE id = ?
    `);

    const result = stmt.run(name, role, avatar || '', req.params.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Miembro no encontrado' });
    }

    res.json({ message: 'Miembro actualizado exitosamente' });
  } catch (error) {
    console.error('Error updating team member:', error);
    res.status(500).json({ error: 'Error al actualizar miembro' });
  }
});

// DELETE - Eliminar miembro
router.delete('/:id', (req, res) => {
  try {
    const result = db.prepare('DELETE FROM team_members WHERE id = ?').run(req.params.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Miembro no encontrado' });
    }

    res.json({ message: 'Miembro eliminado exitosamente' });
  } catch (error) {
    console.error('Error deleting team member:', error);
    res.status(500).json({ error: 'Error al eliminar miembro' });
  }
});

export default router;
