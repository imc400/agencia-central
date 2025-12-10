import express from 'express';
import cors from 'cors';
import { initializeDatabase } from './database.js';

import clientsRouter from './routes/clients.js';
import projectsRouter from './routes/projects.js';
import leadsRouter from './routes/leads.js';
import teamRouter from './routes/team.js';
import uploadsRouter from './routes/uploads.js';
import employeesRouter from './routes/employees.js';
import expensesRouter from './routes/expenses.js';
import payrollRouter from './routes/payroll.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true
}));
app.use(express.json());

// Inicializar base de datos
initializeDatabase();

// Rutas
app.use('/api/clients', clientsRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/leads', leadsRouter);
app.use('/api/team', teamRouter);
app.use('/api/uploads', uploadsRouter);
app.use('/api/employees', employeesRouter);
app.use('/api/expenses', expensesRouter);
app.use('/api/payroll', payrollRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`API endpoints:`);
  console.log(`  - GET/POST       /api/clients`);
  console.log(`  - GET/PUT/DELETE /api/clients/:id`);
  console.log(`  - GET/POST       /api/projects`);
  console.log(`  - GET/PUT/DELETE /api/projects/:id`);
  console.log(`  - GET/POST       /api/leads`);
  console.log(`  - GET/PUT/DELETE /api/leads/:id`);
  console.log(`  - GET/POST       /api/team`);
  console.log(`  - GET/PUT/DELETE /api/team/:id`);
});
