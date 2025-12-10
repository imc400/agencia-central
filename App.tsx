
import React, { useState, useEffect } from 'react';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { ClientList } from './components/ClientList';
import { ProjectBoard } from './components/ProjectBoard';
import { LeadPipeline } from './components/LeadPipeline';
import { ContactDirectory } from './components/ContactDirectory';
import { EmployeeList } from './components/EmployeeList';
import { ExpenseManager } from './components/ExpenseManager';
import { PayrollManager } from './components/PayrollManager';
import { MOCK_TEAM } from './constants';
import { AgencyData, Client, Project, Lead, TeamMember, Employee, Expense } from './types';
import * as api from './services/api';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [ufValue, setUfValue] = useState(37500);
  const [usdValue, setUsdValue] = useState(980);

  // State
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [team, setTeam] = useState<TeamMember[]>(MOCK_TEAM);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Cargar datos desde la API al iniciar
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Cargar valores UF y USD real desde mindicador.cl
        const [ufRealValue, usdRealValue] = await Promise.all([
          api.getUfValue(),
          api.getUsdValue()
        ]);
        setUfValue(ufRealValue);
        setUsdValue(usdRealValue);

        const [clientsData, projectsData, leadsData, teamData, employeesData, expensesData] = await Promise.all([
          api.getClients(),
          api.getProjects(),
          api.getLeads(),
          api.getTeam().catch(() => []), // Si falla, usar array vacío
          api.getEmployees().catch(() => []),
          api.getExpenses().catch(() => [])
        ]);

        setClients(clientsData);
        setProjects(projectsData);
        setLeads(leadsData);
        setEmployees(employeesData);
        setExpenses(expensesData);
        if (teamData.length > 0) {
          setTeam(teamData);
        }
      } catch (err) {
        console.error('Error loading data:', err);
        setError('No se pudo conectar con el servidor. Asegúrate de que el backend esté corriendo.');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  // CRUD Handlers - Clients
  const handleAddClient = async (client: Client) => {
    try {
      await api.createClient(client);
      setClients(prev => [...prev, client]);
    } catch (err) {
      console.error('Error creating client:', err);
      alert('Error al crear cliente');
    }
  };

  const handleUpdateClient = async (client: Client) => {
    try {
      await api.updateClient(client.id, client);
      setClients(prev => prev.map(c => c.id === client.id ? client : c));
    } catch (err) {
      console.error('Error updating client:', err);
      alert('Error al actualizar cliente');
    }
  };

  const handleDeleteClient = async (id: string) => {
    try {
      await api.deleteClient(id);
      setClients(prev => prev.filter(c => c.id !== id));
    } catch (err) {
      console.error('Error deleting client:', err);
      alert('Error al eliminar cliente');
    }
  };

  // CRUD Handlers - Projects
  const handleAddProject = async (project: Project) => {
    try {
      await api.createProject(project);
      setProjects(prev => [...prev, project]);
    } catch (err) {
      console.error('Error creating project:', err);
      alert('Error al crear proyecto');
    }
  };

  const handleUpdateProject = async (project: Project) => {
    try {
      await api.updateProject(project.id, project);
      setProjects(prev => prev.map(p => p.id === project.id ? project : p));
    } catch (err) {
      console.error('Error updating project:', err);
      alert('Error al actualizar proyecto');
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    if (window.confirm('¿Estás seguro de que quieres eliminar este proyecto?')) {
      try {
        await api.deleteProject(projectId);
        setProjects(prev => prev.filter(p => p.id !== projectId));
      } catch (err) {
        console.error('Error deleting project:', err);
        alert('Error al eliminar proyecto');
      }
    }
  };

  // CRUD Handlers - Leads
  const handleAddLead = async (lead: Lead) => {
    try {
      await api.createLead(lead);
      setLeads(prev => [...prev, lead]);
    } catch (err) {
      console.error('Error creating lead:', err);
      alert('Error al crear lead');
    }
  };

  const handleUpdateLead = async (lead: Lead) => {
    try {
      await api.updateLead(lead.id, lead);
      setLeads(prev => prev.map(l => l.id === lead.id ? lead : l));
    } catch (err) {
      console.error('Error updating lead:', err);
      alert('Error al actualizar lead');
    }
  };

  const handleDeleteLead = async (id: string) => {
    try {
      await api.deleteLead(id);
      setLeads(prev => prev.filter(l => l.id !== id));
    } catch (err) {
      console.error('Error deleting lead:', err);
      alert('Error al eliminar lead');
    }
  };

  // CRUD Handlers - Employees
  const handleAddEmployee = async (employee: Employee) => {
    try {
      await api.createEmployee(employee);
      setEmployees(prev => [...prev, employee]);
    } catch (err) {
      console.error('Error creating employee:', err);
      alert('Error al crear empleado');
    }
  };

  const handleUpdateEmployee = async (employee: Employee) => {
    try {
      await api.updateEmployee(employee.id, employee);
      setEmployees(prev => prev.map(e => e.id === employee.id ? employee : e));
    } catch (err) {
      console.error('Error updating employee:', err);
      alert('Error al actualizar empleado');
    }
  };

  const handleDeleteEmployee = async (id: string) => {
    try {
      await api.deleteEmployee(id);
      setEmployees(prev => prev.filter(e => e.id !== id));
    } catch (err) {
      console.error('Error deleting employee:', err);
      alert('Error al eliminar empleado');
    }
  };

  // CRUD Handlers - Expenses
  const handleAddExpense = async (expense: Expense) => {
    try {
      await api.createExpense(expense);
      setExpenses(prev => [...prev, expense]);
    } catch (err) {
      console.error('Error creating expense:', err);
      alert('Error al crear gasto');
    }
  };

  const handleUpdateExpense = async (expense: Expense) => {
    try {
      await api.updateExpense(expense.id, expense);
      setExpenses(prev => prev.map(e => e.id === expense.id ? expense : e));
    } catch (err) {
      console.error('Error updating expense:', err);
      alert('Error al actualizar gasto');
    }
  };

  const handleDeleteExpense = async (id: string) => {
    try {
      await api.deleteExpense(id);
      setExpenses(prev => prev.filter(e => e.id !== id));
    } catch (err) {
      console.error('Error deleting expense:', err);
      alert('Error al eliminar gasto');
    }
  };

  const fullData: AgencyData = { clients, projects, team, leads, employees, expenses };

  // Pantalla de carga
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sky-500 mx-auto mb-4"></div>
          <p className="text-slate-400">Cargando datos...</p>
        </div>
      </div>
    );
  }

  // Pantalla de error de conexión
  if (error) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-slate-800 rounded-lg p-8 max-w-md text-center border border-red-500/30">
          <div className="text-red-400 text-5xl mb-4">⚠️</div>
          <h2 className="text-xl font-semibold text-white mb-2">Error de Conexión</h2>
          <p className="text-slate-400 mb-6">{error}</p>
          <div className="text-left bg-slate-900 rounded p-4 mb-4">
            <p className="text-slate-300 text-sm font-mono">
              cd server<br/>
              npm install<br/>
              npm run dev
            </p>
          </div>
          <button
            onClick={() => window.location.reload()}
            className="bg-sky-600 hover:bg-sky-700 text-white px-6 py-2 rounded-lg transition-colors"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard data={fullData} ufValue={ufValue} usdValue={usdValue} />;
      case 'leads':
        return (
            <LeadPipeline
                leads={leads}
                clients={clients}
                ufValue={ufValue}
                onAddLead={handleAddLead}
                onUpdateLead={handleUpdateLead}
                onDeleteLead={handleDeleteLead}
            />
        );
      case 'clients':
        return (
          <ClientList
            clients={clients}
            projects={projects}
            ufValue={ufValue}
            onAddClient={handleAddClient}
            onUpdateClient={handleUpdateClient}
            onDeleteClient={handleDeleteClient}
            onAddProject={handleAddProject}
            onUpdateProject={handleUpdateProject}
            onDeleteProject={handleDeleteProject}
          />
        );
      case 'contacts':
        return (
          <ContactDirectory
            clients={clients}
            leads={leads}
            projects={projects}
            team={team}
            ufValue={ufValue}
            onAddClient={handleAddClient}
            onAddProject={handleAddProject}
            onUpdateClient={handleUpdateClient}
            onUpdateLead={handleUpdateLead}
            onDeleteClient={handleDeleteClient}
            onAddLead={handleAddLead}
            onDeleteLead={handleDeleteLead}
          />
        );
      case 'projects':
        return (
          <ProjectBoard
            projects={projects}
            clients={clients}
            team={team}
            ufValue={ufValue}
            onAddProject={handleAddProject}
            onUpdateProject={handleUpdateProject}
            onDeleteProject={handleDeleteProject}
          />
        );
      case 'employees':
        return (
          <EmployeeList
            employees={employees}
            ufValue={ufValue}
            onAddEmployee={handleAddEmployee}
            onUpdateEmployee={handleUpdateEmployee}
            onDeleteEmployee={handleDeleteEmployee}
          />
        );
      case 'expenses':
        return (
          <ExpenseManager
            expenses={expenses}
            ufValue={ufValue}
            usdValue={usdValue}
            onAddExpense={handleAddExpense}
            onUpdateExpense={handleUpdateExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        );
      case 'payroll':
        return <PayrollManager />;
      default:
        return <Dashboard data={fullData} ufValue={ufValue} usdValue={usdValue} />;
    }
  };

  return (
    <Layout activeTab={activeTab} onTabChange={setActiveTab} ufValue={ufValue} onUfChange={setUfValue}>
      {renderContent()}
    </Layout>
  );
}

export default App;
