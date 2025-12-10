const API_BASE = 'http://localhost:3001/api';

async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Error de conexión' }));
    throw new Error(error.error || `HTTP error! status: ${response.status}`);
  }

  return response.json();
}

// ===================== CLIENTS =====================

export async function getClients() {
  return fetchApi<any[]>('/clients');
}

export async function getClient(id: string) {
  return fetchApi<any>(`/clients/${id}`);
}

export async function createClient(client: any) {
  return fetchApi<{ id: string }>('/clients', {
    method: 'POST',
    body: JSON.stringify(client),
  });
}

export async function updateClient(id: string, client: any) {
  return fetchApi<{ message: string }>(`/clients/${id}`, {
    method: 'PUT',
    body: JSON.stringify(client),
  });
}

export async function deleteClient(id: string) {
  return fetchApi<{ message: string }>(`/clients/${id}`, {
    method: 'DELETE',
  });
}

// ===================== PROJECTS =====================

export async function getProjects() {
  return fetchApi<any[]>('/projects');
}

export async function getProjectsByClient(clientId: string) {
  return fetchApi<any[]>(`/projects/client/${clientId}`);
}

export async function getProject(id: string) {
  return fetchApi<any>(`/projects/${id}`);
}

export async function createProject(project: any) {
  return fetchApi<{ id: string }>('/projects', {
    method: 'POST',
    body: JSON.stringify(project),
  });
}

export async function updateProject(id: string, project: any) {
  return fetchApi<{ message: string }>(`/projects/${id}`, {
    method: 'PUT',
    body: JSON.stringify(project),
  });
}

export async function deleteProject(id: string) {
  return fetchApi<{ message: string }>(`/projects/${id}`, {
    method: 'DELETE',
  });
}

// ===================== LEADS =====================

export async function getLeads() {
  return fetchApi<any[]>('/leads');
}

export async function getLead(id: string) {
  return fetchApi<any>(`/leads/${id}`);
}

export async function createLead(lead: any) {
  return fetchApi<{ id: string }>('/leads', {
    method: 'POST',
    body: JSON.stringify(lead),
  });
}

export async function updateLead(id: string, lead: any) {
  return fetchApi<{ message: string }>(`/leads/${id}`, {
    method: 'PUT',
    body: JSON.stringify(lead),
  });
}

export async function deleteLead(id: string) {
  return fetchApi<{ message: string }>(`/leads/${id}`, {
    method: 'DELETE',
  });
}

// ===================== TEAM =====================

export async function getTeam() {
  return fetchApi<any[]>('/team');
}

export async function getTeamMember(id: string) {
  return fetchApi<any>(`/team/${id}`);
}

export async function createTeamMember(member: any) {
  return fetchApi<{ id: string }>('/team', {
    method: 'POST',
    body: JSON.stringify(member),
  });
}

export async function updateTeamMember(id: string, member: any) {
  return fetchApi<{ message: string }>(`/team/${id}`, {
    method: 'PUT',
    body: JSON.stringify(member),
  });
}

export async function deleteTeamMember(id: string) {
  return fetchApi<{ message: string }>(`/team/${id}`, {
    method: 'DELETE',
  });
}

// ===================== UPLOADS =====================

export async function uploadFile(file: File) {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_BASE}/uploads`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Error de conexión' }));
    throw new Error(error.error || `HTTP error! status: ${response.status}`);
  }

  return response.json();
}

export function getFileUrl(fileName: string) {
  return `${API_BASE}/uploads/${fileName}`;
}

export async function deleteFile(fileName: string) {
  return fetchApi<{ message: string }>(`/uploads/${fileName}`, {
    method: 'DELETE',
  });
}

// ===================== HEALTH CHECK =====================

export async function healthCheck() {
  return fetchApi<{ status: string; timestamp: string }>('/health');
}

// ===================== UF VALUE =====================

export async function getUfValue(): Promise<number> {
  try {
    const response = await fetch('https://mindicador.cl/api/uf');
    if (!response.ok) {
      throw new Error('Error fetching UF value');
    }
    const data = await response.json();
    // Retorna el valor más reciente
    if (data.serie && data.serie.length > 0) {
      return data.serie[0].valor;
    }
    throw new Error('No UF data available');
  } catch (error) {
    console.error('Error fetching UF:', error);
    // Fallback value si falla la API
    return 39643.59;
  }
}

// ===================== EMPLOYEES =====================

export async function getEmployees() {
  return fetchApi<any[]>('/employees');
}

export async function getEmployee(id: string) {
  return fetchApi<any>(`/employees/${id}`);
}

export async function createEmployee(employee: any) {
  return fetchApi<{ id: string }>('/employees', {
    method: 'POST',
    body: JSON.stringify(employee),
  });
}

export async function updateEmployee(id: string, employee: any) {
  return fetchApi<{ message: string }>(`/employees/${id}`, {
    method: 'PUT',
    body: JSON.stringify(employee),
  });
}

export async function deleteEmployee(id: string) {
  return fetchApi<{ message: string }>(`/employees/${id}`, {
    method: 'DELETE',
  });
}

export async function getActiveEmployees() {
  return fetchApi<any[]>('/employees/active/list');
}

// ===================== EXPENSES =====================

export async function getExpenses(filters?: { category?: string; type?: string; month?: string }) {
  let url = '/expenses';
  const params = new URLSearchParams();

  if (filters?.category) params.append('category', filters.category);
  if (filters?.type) params.append('type', filters.type);
  if (filters?.month) params.append('month', filters.month);

  const queryString = params.toString();
  if (queryString) url += `?${queryString}`;

  return fetchApi<any[]>(url);
}

export async function getExpensesByMonth(yearMonth: string) {
  return fetchApi<{ expenses: any[]; totals: { fixed: number; variable: number; total: number } }>(
    `/expenses/month/${yearMonth}`
  );
}

export async function getRecurringExpenses() {
  return fetchApi<any[]>('/expenses/recurring/list');
}

export async function getExpense(id: string) {
  return fetchApi<any>(`/expenses/${id}`);
}

export async function createExpense(expense: any) {
  return fetchApi<{ id: string }>('/expenses', {
    method: 'POST',
    body: JSON.stringify(expense),
  });
}

export async function updateExpense(id: string, expense: any) {
  return fetchApi<{ message: string }>(`/expenses/${id}`, {
    method: 'PUT',
    body: JSON.stringify(expense),
  });
}

export async function deleteExpense(id: string) {
  return fetchApi<{ message: string }>(`/expenses/${id}`, {
    method: 'DELETE',
  });
}

export async function getExpenseCategories() {
  return fetchApi<any[]>('/expenses/categories/list');
}

// ===================== PAYROLL =====================

export async function getPayrollPeriods() {
  return fetchApi<any[]>('/payroll/periods');
}

export async function getPayrollPeriod(yearMonth: string) {
  return fetchApi<any>(`/payroll/periods/${yearMonth}`);
}

export async function createPayrollPeriod(data: {
  yearMonth: string;
  ufValue: number;
  utmValue: number;
  immValue: number;
  notes?: string;
}) {
  return fetchApi<any>('/payroll/periods', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updatePayrollStatus(id: string, status: 'DRAFT' | 'CONFIRMED' | 'PAID') {
  return fetchApi<{ message: string }>(`/payroll/periods/${id}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });
}

export async function deletePayrollPeriod(id: string) {
  return fetchApi<{ message: string }>(`/payroll/periods/${id}`, {
    method: 'DELETE',
  });
}

export async function updatePayrollEntry(id: string, data: {
  otherBonuses?: number;
  otherDeductions?: number;
  daysWorked?: number;
  notes?: string;
}) {
  return fetchApi<{ message: string; netSalary: number }>(`/payroll/entries/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function getPayrollSummary(yearMonth: string) {
  return fetchApi<{
    yearMonth: string;
    totalNetSalaries: number;
    totalEmployerCost: number;
    employeeCount: number;
    status: string | null;
    exists: boolean;
  }>(`/payroll/summary/${yearMonth}`);
}

// ===================== UTM VALUE =====================

export async function getUtmValue(): Promise<number> {
  try {
    const response = await fetch('https://mindicador.cl/api/utm');
    if (!response.ok) {
      throw new Error('Error fetching UTM value');
    }
    const data = await response.json();
    if (data.serie && data.serie.length > 0) {
      return data.serie[0].valor;
    }
    throw new Error('No UTM data available');
  } catch (error) {
    console.error('Error fetching UTM:', error);
    return 69265; // Fallback UTM Oct 2024
  }
}

// ===================== USD VALUE =====================

export async function getUsdValue(): Promise<number> {
  try {
    const response = await fetch('https://mindicador.cl/api/dolar');
    if (!response.ok) {
      throw new Error('Error fetching USD value');
    }
    const data = await response.json();
    // Retorna el valor más reciente del dólar
    if (data.serie && data.serie.length > 0) {
      return data.serie[0].valor;
    }
    throw new Error('No USD data available');
  } catch (error) {
    console.error('Error fetching USD:', error);
    // Fallback value si falla la API (valor aproximado dic 2024)
    return 980;
  }
}

// Obtener valor histórico del dólar para una fecha específica
// Formato fecha: YYYY-MM-DD
export async function getHistoricalUsdValue(date: string): Promise<number> {
  try {
    // Convertir de YYYY-MM-DD a DD-MM-YYYY (formato que usa mindicador.cl)
    const [year, month, day] = date.split('-');
    const formattedDate = `${day}-${month}-${year}`;

    const response = await fetch(`https://mindicador.cl/api/dolar/${formattedDate}`);
    if (!response.ok) {
      throw new Error('Error fetching historical USD value');
    }
    const data = await response.json();
    if (data.serie && data.serie.length > 0) {
      return data.serie[0].valor;
    }
    throw new Error('No historical USD data available');
  } catch (error) {
    console.error('Error fetching historical USD:', error);
    // Si falla, intentar obtener el valor actual como fallback
    return getUsdValue();
  }
}

// Obtener valor histórico de la UF para una fecha específica
// Formato fecha: YYYY-MM-DD
export async function getHistoricalUfValue(date: string): Promise<number> {
  try {
    // Convertir de YYYY-MM-DD a DD-MM-YYYY (formato que usa mindicador.cl)
    const [year, month, day] = date.split('-');
    const formattedDate = `${day}-${month}-${year}`;

    const response = await fetch(`https://mindicador.cl/api/uf/${formattedDate}`);
    if (!response.ok) {
      throw new Error('Error fetching historical UF value');
    }
    const data = await response.json();
    if (data.serie && data.serie.length > 0) {
      return data.serie[0].valor;
    }
    throw new Error('No historical UF data available');
  } catch (error) {
    console.error('Error fetching historical UF:', error);
    // Si falla, intentar obtener el valor actual como fallback
    return getUfValue();
  }
}
