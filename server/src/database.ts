import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, '..', 'data', 'agencia.db');

// Crear directorio data si no existe
import fs from 'fs';
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(dbPath);

// Habilitar foreign keys
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeDatabase() {
  // Tabla de miembros del equipo
  db.exec(`
    CREATE TABLE IF NOT EXISTS team_members (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      avatar TEXT
    )
  `);

  // Tabla de clientes
  db.exec(`
    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      company TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      monthly_fee REAL NOT NULL DEFAULT 0,
      original_amount REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'CLP',
      is_active INTEGER NOT NULL DEFAULT 1,
      billing_schedule TEXT DEFAULT '{}',
      onboarding_date TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Tabla de proyectos
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL,
      name TEXT NOT NULL,
      service_type TEXT NOT NULL,
      owner_id TEXT,
      status TEXT NOT NULL DEFAULT 'PLANNING',
      start_date TEXT,
      due_date TEXT,
      description TEXT,
      budget REAL NOT NULL DEFAULT 0,
      original_amount REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'CLP',
      files TEXT DEFAULT '[]',
      payments TEXT DEFAULT '[]',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
    )
  `);

  // Tabla de leads
  db.exec(`
    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY,
      company_name TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      email TEXT,
      service_interest TEXT NOT NULL,
      estimated_value REAL NOT NULL DEFAULT 0,
      original_amount REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'CLP',
      client_id TEXT,
      status TEXT NOT NULL DEFAULT 'NEW',
      requirements TEXT,
      files TEXT DEFAULT '[]',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Migración: agregar columnas nuevas si no existen
  try {
    db.exec(`ALTER TABLE leads ADD COLUMN original_amount REAL NOT NULL DEFAULT 0`);
  } catch (e) { /* columna ya existe */ }

  try {
    db.exec(`ALTER TABLE leads ADD COLUMN currency TEXT NOT NULL DEFAULT 'CLP'`);
  } catch (e) { /* columna ya existe */ }

  try {
    db.exec(`ALTER TABLE leads ADD COLUMN client_id TEXT`);
  } catch (e) { /* columna ya existe */ }

  // Migraciones para proyectos
  try {
    db.exec(`ALTER TABLE projects ADD COLUMN start_date TEXT`);
  } catch (e) { /* columna ya existe */ }

  try {
    db.exec(`ALTER TABLE projects ADD COLUMN payments TEXT DEFAULT '[]'`);
  } catch (e) { /* columna ya existe */ }

  // ===================== NUEVAS TABLAS: EMPLEADOS Y GASTOS =====================

  // Migración: agregar columna telework_allowance si no existe
  try {
    db.exec(`ALTER TABLE employees ADD COLUMN telework_allowance REAL DEFAULT 0`);
  } catch (e) { /* columna ya existe */ }

  // Migración: agregar campo de líquido pactado
  try {
    db.exec(`ALTER TABLE employees ADD COLUMN agreed_net_salary REAL`);
  } catch (e) { /* columna ya existe */ }

  // Migración: renombrar campos de asignaciones
  try {
    db.exec(`ALTER TABLE employees ADD COLUMN colacion_allowance REAL DEFAULT 0`);
  } catch (e) { /* columna ya existe */ }

  try {
    db.exec(`ALTER TABLE employees ADD COLUMN movilizacion_allowance REAL DEFAULT 0`);
  } catch (e) { /* columna ya existe */ }

  // Migración: agregar contract_type y campos de honorarios
  try {
    db.exec(`ALTER TABLE employees ADD COLUMN contract_type TEXT DEFAULT 'EMPLEADO'`);
  } catch (e) { /* columna ya existe */ }

  try {
    db.exec(`ALTER TABLE employees ADD COLUMN honorarios_bruto REAL DEFAULT 0`);
  } catch (e) { /* columna ya existe */ }

  try {
    db.exec(`ALTER TABLE employees ADD COLUMN retencion_honorarios REAL DEFAULT 0`);
  } catch (e) { /* columna ya existe */ }

  // Tabla de empleados
  db.exec(`
    CREATE TABLE IF NOT EXISTS employees (
      id TEXT PRIMARY KEY,
      rut TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      position TEXT NOT NULL,
      department TEXT,
      hire_date TEXT NOT NULL,
      termination_date TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,

      -- Datos salariales
      gross_salary REAL NOT NULL,

      -- AFP
      afp_type TEXT NOT NULL,
      afp_rate REAL NOT NULL,

      -- Salud
      health_type TEXT NOT NULL,
      isapre_name TEXT,
      isapre_uf REAL DEFAULT 0,
      health_rate REAL NOT NULL DEFAULT 0.07,

      -- AFC (Seguro Cesantía)
      afc_worker_rate REAL NOT NULL DEFAULT 0.006,
      afc_employer_rate REAL NOT NULL DEFAULT 0.024,

      -- Mutual
      mutual_rate REAL DEFAULT 0.0093,

      -- Beneficios
      has_gratification INTEGER DEFAULT 1,
      transport_allowance REAL DEFAULT 0,
      lunch_allowance REAL DEFAULT 0,
      telework_allowance REAL DEFAULT 0,

      avatar TEXT,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Tabla de categorías de gastos
  db.exec(`
    CREATE TABLE IF NOT EXISTS expense_categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      icon TEXT,
      color TEXT,
      is_active INTEGER DEFAULT 1
    )
  `);

  // Insertar categorías por defecto si no existen
  const defaultCategories = [
    { id: 'cat_software', name: 'SOFTWARE', icon: 'Cloud', color: '#6366f1' },
    { id: 'cat_arriendo', name: 'ARRIENDO', icon: 'Building2', color: '#8b5cf6' },
    { id: 'cat_servicios', name: 'SERVICIOS_BASICOS', icon: 'Zap', color: '#f59e0b' },
    { id: 'cat_marketing', name: 'MARKETING', icon: 'Megaphone', color: '#ec4899' },
    { id: 'cat_equipamiento', name: 'EQUIPAMIENTO', icon: 'Monitor', color: '#14b8a6' },
    { id: 'cat_contabilidad', name: 'CONTABILIDAD', icon: 'Calculator', color: '#64748b' },
    { id: 'cat_legal', name: 'LEGAL', icon: 'Scale', color: '#78716c' },
    { id: 'cat_impuestos', name: 'IMPUESTOS', icon: 'Receipt', color: '#ef4444' },
    { id: 'cat_bancarios', name: 'BANCARIOS', icon: 'Landmark', color: '#0ea5e9' },
    { id: 'cat_otros', name: 'OTROS', icon: 'MoreHorizontal', color: '#94a3b8' }
  ];

  const insertCategory = db.prepare(`
    INSERT OR IGNORE INTO expense_categories (id, name, icon, color, is_active)
    VALUES (?, ?, ?, ?, 1)
  `);

  for (const cat of defaultCategories) {
    insertCategory.run(cat.id, cat.name, cat.icon, cat.color);
  }

  // Tabla de gastos
  db.exec(`
    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      amount REAL NOT NULL,
      original_amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'CLP',

      category TEXT NOT NULL,
      subcategory TEXT,
      expense_type TEXT NOT NULL,

      expense_date TEXT NOT NULL,

      is_recurring INTEGER DEFAULT 0,
      recurrence_day INTEGER,
      start_date TEXT,
      end_date TEXT,

      provider TEXT,
      invoice_number TEXT,

      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Tabla de configuraciones
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Insertar configuraciones por defecto
  const defaultSettings = [
    { key: 'imm_value', value: '529000' },  // Ingreso Mínimo Mensual (ajustado para Previred 2024)
    { key: 'uf_fallback', value: '39643' },
    { key: 'mutual_base_rate', value: '0.0093' },
    { key: 'sis_rate', value: '0.0141' },
    { key: 'afp_tope_uf', value: '81.6' },
    { key: 'afc_tope_uf', value: '122.6' }
  ];

  const insertSetting = db.prepare(`
    INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)
  `);

  for (const setting of defaultSettings) {
    insertSetting.run(setting.key, setting.value);
  }

  // ===================== TABLAS DE NÓMINA MENSUAL =====================

  // Períodos de nómina (un registro por mes procesado)
  db.exec(`
    CREATE TABLE IF NOT EXISTS payroll_periods (
      id TEXT PRIMARY KEY,
      year_month TEXT NOT NULL UNIQUE,

      -- Valores económicos del período
      uf_value REAL NOT NULL,
      utm_value REAL NOT NULL,
      imm_value REAL NOT NULL,

      -- Estado
      status TEXT NOT NULL DEFAULT 'DRAFT',

      -- Totales calculados
      total_net_salaries REAL NOT NULL DEFAULT 0,
      total_employer_cost REAL NOT NULL DEFAULT 0,
      employee_count INTEGER NOT NULL DEFAULT 0,

      -- Fechas
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      confirmed_at TEXT,
      paid_at TEXT,

      notes TEXT
    )
  `);

  // Liquidaciones individuales por empleado por período
  db.exec(`
    CREATE TABLE IF NOT EXISTS payroll_entries (
      id TEXT PRIMARY KEY,
      payroll_period_id TEXT NOT NULL,
      employee_id TEXT NOT NULL,

      -- Snapshot de datos del empleado
      employee_name TEXT NOT NULL,
      employee_rut TEXT NOT NULL,
      position TEXT NOT NULL,

      -- Líquido pactado (el acuerdo con el empleado)
      agreed_net_salary REAL DEFAULT 0,

      -- Haberes
      gross_salary REAL NOT NULL,
      gratification REAL NOT NULL DEFAULT 0,
      colacion_allowance REAL NOT NULL DEFAULT 0,
      movilizacion_allowance REAL NOT NULL DEFAULT 0,
      telework_allowance REAL NOT NULL DEFAULT 0,
      other_bonuses REAL NOT NULL DEFAULT 0,
      total_haberes REAL NOT NULL,

      -- Descuentos trabajador
      afp_type TEXT NOT NULL,
      afp_amount REAL NOT NULL,
      health_type TEXT NOT NULL,
      health_amount REAL NOT NULL,
      afc_worker_amount REAL NOT NULL,
      income_tax REAL NOT NULL DEFAULT 0,
      other_deductions REAL NOT NULL DEFAULT 0,
      total_descuentos REAL NOT NULL,

      -- Sueldo líquido
      net_salary REAL NOT NULL,

      -- Costos empleador
      afc_employer_amount REAL NOT NULL,
      mutual_amount REAL NOT NULL,
      sis_amount REAL NOT NULL,
      total_employer_cost REAL NOT NULL,

      -- Total a pagar en Previred
      total_previred REAL NOT NULL DEFAULT 0,

      -- Info adicional
      taxable_income REAL NOT NULL,
      days_worked INTEGER NOT NULL DEFAULT 30,

      notes TEXT,

      FOREIGN KEY (payroll_period_id) REFERENCES payroll_periods(id) ON DELETE CASCADE,
      UNIQUE(payroll_period_id, employee_id)
    )
  `);

  // Migraciones para payroll_entries
  try {
    db.exec(`ALTER TABLE payroll_entries ADD COLUMN agreed_net_salary REAL DEFAULT 0`);
  } catch (e) { /* columna ya existe */ }

  try {
    db.exec(`ALTER TABLE payroll_entries ADD COLUMN colacion_allowance REAL DEFAULT 0`);
  } catch (e) { /* columna ya existe */ }

  try {
    db.exec(`ALTER TABLE payroll_entries ADD COLUMN movilizacion_allowance REAL DEFAULT 0`);
  } catch (e) { /* columna ya existe */ }

  try {
    db.exec(`ALTER TABLE payroll_entries ADD COLUMN total_previred REAL DEFAULT 0`);
  } catch (e) { /* columna ya existe */ }

  // Crear directorio para uploads
  const uploadsDir = path.join(__dirname, '..', 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  console.log('Database initialized successfully');
}

export default db;
