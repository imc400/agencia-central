
import { Client, Project, TeamMember, ProjectStatus, ServiceType, Lead, LeadStatus } from './types';

export const MOCK_TEAM: TeamMember[] = [
  { id: 't1', name: 'Ana Garcia', role: 'Project Manager', avatar: 'https://picsum.photos/seed/ana/150' },
  { id: 't2', name: 'Carlos Ruiz', role: 'SEO Specialist', avatar: 'https://picsum.photos/seed/carlos/150' },
  { id: 't3', name: 'Sofia Lopez', role: 'Content Creator', avatar: 'https://picsum.photos/seed/sofia/150' },
  { id: 't4', name: 'Miguel Angel', role: 'Developer', avatar: 'https://picsum.photos/seed/miguel/150' },
];

const DEFAULT_UF = 37500;

export const INITIAL_CLIENTS: Client[] = [
  {
    id: 'c1',
    name: 'Contacto Spotessence',
    company: 'Spotessence',
    email: 'contacto@spotessence.cl',
    phone: '',
    monthlyFee: 50 * DEFAULT_UF,
    originalAmount: 50,
    currency: 'UF',
    isActive: true,
    billingSchedule: {},
    onboardingDate: '2023-01-15',
  },
  {
    id: 'c2',
    name: 'Contacto Nativo',
    company: 'Nativo el Plomo',
    email: 'contacto@nativo.cl',
    phone: '',
    monthlyFee: 18 * DEFAULT_UF,
    originalAmount: 18,
    currency: 'UF',
    isActive: true,
    billingSchedule: {},
    onboardingDate: '2023-03-10',
  },
  {
    id: 'c3',
    name: 'Ximena Rogat',
    company: 'Ximena Rogat',
    email: 'ximena@rogat.cl',
    phone: '',
    monthlyFee: 15 * DEFAULT_UF,
    originalAmount: 15,
    currency: 'UF',
    isActive: true,
    billingSchedule: {},
    onboardingDate: '2023-06-05',
  },
  {
    id: 'c4',
    name: 'Contacto Terrafirme',
    company: 'Terrafirme',
    email: 'contacto@terrafirme.cl',
    phone: '',
    monthlyFee: 40 * DEFAULT_UF,
    originalAmount: 40,
    currency: 'UF',
    isActive: true,
    billingSchedule: {},
    onboardingDate: '2023-02-20',
  },
  {
    id: 'c5',
    name: 'Contacto HCG',
    company: 'Inmobiliaria HCG',
    email: 'finanzas@hcg.cl',
    phone: '',
    monthlyFee: 20 * DEFAULT_UF,
    originalAmount: 20,
    currency: 'UF',
    isActive: true,
    billingSchedule: {},
    onboardingDate: '2023-08-15',
  },
  {
    id: 'c6',
    name: 'Contacto Rebels',
    company: 'Rebels',
    email: 'marketing@rebels.cl',
    phone: '',
    monthlyFee: 20 * DEFAULT_UF,
    originalAmount: 20,
    currency: 'UF',
    isActive: true,
    billingSchedule: {},
    onboardingDate: '2023-09-01',
  },
  {
    id: 'c7',
    name: 'Contacto B-Wild',
    company: 'B-Wild',
    email: 'team@bwild.cl',
    phone: '',
    monthlyFee: 40 * DEFAULT_UF,
    originalAmount: 40,
    currency: 'UF',
    isActive: true,
    billingSchedule: {},
    onboardingDate: '2023-10-01',
  }
];

// Helper to get dates relative to now for better demo experience
const today = new Date();
const nextMonth = new Date(new Date().setMonth(today.getMonth() + 1));

const fmtDate = (date: Date) => date.toISOString().split('T')[0];

export const INITIAL_PROJECTS: Project[] = [
  {
    id: 'p1',
    clientId: 'c1',
    name: 'Campaña Lanzamiento Q4',
    serviceType: ServiceType.SEM,
    ownerId: 't2',
    status: ProjectStatus.IN_PROGRESS,
    dueDate: fmtDate(today),
    description: 'Gestión de campañas de Google Ads para lanzamiento de nuevos departamentos.',
    budget: 0, // Fee mensual
    originalAmount: 0,
    currency: 'CLP',
    files: []
  },
  {
    id: 'p2',
    clientId: 'c4',
    name: 'Rediseño Web Corporativa',
    serviceType: ServiceType.WEB_DEV,
    ownerId: 't4',
    status: ProjectStatus.REVIEW,
    dueDate: fmtDate(nextMonth),
    description: 'Actualización completa del sitio web en WordPress.',
    budget: 25 * DEFAULT_UF, // Extra project example
    originalAmount: 25,
    currency: 'UF',
    files: []
  }
];

export const INITIAL_LEADS: Lead[] = [
  {
    id: 'l1',
    companyName: 'Constructora Andes',
    contactName: 'Felipe M.',
    email: 'felipe@andes.cl',
    serviceInterest: ServiceType.SEM,
    estimatedValue: 1500000,
    status: LeadStatus.PROPOSAL,
    requirements: 'Buscan aumentar leads calificados para proyecto en La Florida.',
    files: [],
    createdAt: '2023-10-01'
  }
];
