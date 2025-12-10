
import React, { useState, useEffect } from 'react';
import { Client, Lead, Project, TeamMember, ProjectStatus, LeadStatus, ServiceType, Currency } from '../types';
import { Search, Building, User, Mail, Phone, Calendar, DollarSign, ExternalLink, Paperclip, Briefcase, Plus, X, Pencil, Save, Clock, History, Trash2, UserPlus } from 'lucide-react';

interface ContactDirectoryProps {
  clients: Client[];
  leads: Lead[];
  projects: Project[];
  team: TeamMember[];
  ufValue: number;
  onAddClient: (client: Client) => void;
  onAddProject: (project: Project) => void;
  onUpdateClient: (client: Client) => void;
  onUpdateLead: (lead: Lead) => void;
  onDeleteClient: (id: string) => void;
  onAddLead: (lead: Lead) => void;
  onDeleteLead: (id: string) => void;
}

interface CombinedContact {
    id: string;
    type: 'CLIENT' | 'LEAD';
    name: string;
    company: string;
    email: string;
    phone?: string;
    status: string;
    ltv: number;
    originalObject: Client | Lead;
}

export const ContactDirectory: React.FC<ContactDirectoryProps> = ({
  clients, leads, projects, team, ufValue,
  onAddClient, onAddProject, onUpdateClient, onUpdateLead, onDeleteClient, onAddLead, onDeleteLead
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedContact, setSelectedContact] = useState<CombinedContact | null>(null);

  // Modal para nuevo contacto
  const [isNewContactModalOpen, setIsNewContactModalOpen] = useState(false);
  const [newContactType, setNewContactType] = useState<'CLIENT' | 'LEAD'>('CLIENT');
  const [newContactForm, setNewContactForm] = useState({
    name: '',
    company: '',
    email: '',
    phone: '',
    // Cliente específico
    originalAmount: 0,
    currency: 'UF' as Currency,
    onboardingDate: new Date().toISOString().split('T')[0],
    // Lead específico
    serviceInterest: ServiceType.SEO,
    estimatedValue: 0,
    requirements: ''
  });

  // Edit Mode State
  const [isEditing, setIsEditing] = useState(false);
  const [editFormData, setEditFormData] = useState<Partial<Client & Lead>>({});

  // Reset edit state when contact changes
  useEffect(() => {
      setIsEditing(false);
      if (selectedContact) {
          setEditFormData({ ...selectedContact.originalObject });
      }
  }, [selectedContact]);

  // Helper to calculate LTV for a Client
  const calculateClientLTV = (client: Client) => {
      const today = new Date();
      const onboarding = new Date(client.onboardingDate);
      const monthsActive = Math.max(0, (today.getFullYear() - onboarding.getFullYear()) * 12 + (today.getMonth() - onboarding.getMonth()));

      const monthlyRevenue = client.currency === 'UF' ? client.originalAmount * ufValue : client.monthlyFee;
      const recurringLTV = monthlyRevenue * monthsActive;

      const clientProjects = projects.filter(p => p.clientId === client.id && p.status === ProjectStatus.COMPLETED);
      const projectsLTV = clientProjects.reduce((acc, p) => {
          const val = p.currency === 'UF' ? p.originalAmount * ufValue : p.budget;
          return acc + val;
      }, 0);

      return recurringLTV + projectsLTV;
  };

  // Calculate Past Payments for History
  const calculatePaymentHistory = (client: Client) => {
      const history = [];
      const today = new Date();

      for (let i = 0; i < 6; i++) {
          const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
          const key = `${d.getFullYear()}-${d.getMonth()}`;
          const mName = d.toLocaleDateString('es-ES', { month: 'short', year: 'numeric' });

          const adjustment = client.billingSchedule?.[key];
          const baseFee = client.currency === 'UF' ? client.originalAmount * ufValue : client.monthlyFee;

          let amount = baseFee;
          let status = 'Completo';

          // Verificar si es el mes de onboarding para calcular prorrateo automático
          const onboardingDate = new Date(client.onboardingDate);
          const isOnboardingMonth = onboardingDate.getFullYear() === d.getFullYear() &&
                                    onboardingDate.getMonth() === d.getMonth();

          if (adjustment) {
              if (adjustment.status === 'PAUSED') { amount = 0; status = 'Pausado'; }
              else if (adjustment.status === 'PARTIAL') {
                  amount = (baseFee / 30) * (adjustment.daysActive || 15);
                  status = `Parcial (${adjustment.daysActive}d)`;
              }
          } else if (isOnboardingMonth && onboardingDate.getDate() > 1) {
              // Prorrateo automático por fecha de inicio
              const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
              const daysActive = daysInMonth - onboardingDate.getDate() + 1;
              amount = (baseFee / daysInMonth) * daysActive;
              status = `Inicio día ${onboardingDate.getDate()} (${daysActive}d)`;
          } else if (new Date(client.onboardingDate) > d) {
              amount = 0;
              status = 'Pre-contrato';
          } else if (!client.isActive && i === 0) {
              // Si está inactivo actualmente
          }

          history.push({ date: mName, amount, status });
      }
      return history.reverse();
  };

  // Combine and normalize data
  const allContacts: CombinedContact[] = [
      ...clients.map(c => ({
          id: c.id,
          type: 'CLIENT' as const,
          name: c.name,
          company: c.company,
          email: c.email,
          phone: c.phone,
          status: c.isActive ? 'Cliente Activo' : 'Cliente Inactivo',
          ltv: calculateClientLTV(c),
          originalObject: c
      })),
      ...leads.map(l => ({
          id: l.id,
          type: 'LEAD' as const,
          name: l.contactName,
          company: l.companyName,
          email: l.email,
          phone: '',
          status: l.status,
          ltv: 0,
          originalObject: l
      }))
  ];

  const filteredContacts = allContacts.filter(c =>
     c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
     c.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
     c.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const fmtMoney = (amount: number) => {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(amount);
  };

  const handleSaveContact = () => {
      if (!selectedContact) return;

      if (selectedContact.type === 'CLIENT') {
          const updatedClient: Client = {
              ...(selectedContact.originalObject as Client),
              name: editFormData.name || '',
              company: editFormData.company || '',
              email: editFormData.email || '',
              phone: editFormData.phone || '',
              onboardingDate: editFormData.onboardingDate || '',
              originalAmount: editFormData.originalAmount || 0,
              currency: editFormData.currency as Currency || 'CLP',
              monthlyFee: (editFormData.currency === 'UF' ? (editFormData.originalAmount || 0) * ufValue : (editFormData.originalAmount || 0))
          };
          onUpdateClient(updatedClient);
          setSelectedContact({
              ...selectedContact,
              name: updatedClient.name,
              company: updatedClient.company,
              email: updatedClient.email,
              phone: updatedClient.phone,
              originalObject: updatedClient
          });
      } else {
          const updatedLead: Lead = {
              ...(selectedContact.originalObject as Lead),
              contactName: editFormData.contactName || '',
              companyName: editFormData.companyName || '',
              email: editFormData.email || '',
              status: editFormData.status as LeadStatus || LeadStatus.NEW,
              estimatedValue: editFormData.estimatedValue || 0
          };

          onUpdateLead(updatedLead);
          setSelectedContact({
              ...selectedContact,
              name: updatedLead.contactName,
              company: updatedLead.companyName,
              email: updatedLead.email,
              status: updatedLead.status,
              originalObject: updatedLead
          });
      }
      setIsEditing(false);
  };

  const handleDeleteContact = () => {
    if (!selectedContact) return;

    const confirmMsg = selectedContact.type === 'CLIENT'
      ? '¿Estás seguro de eliminar este cliente? Se eliminarán también sus proyectos asociados.'
      : '¿Estás seguro de eliminar este prospecto?';

    if (window.confirm(confirmMsg)) {
      if (selectedContact.type === 'CLIENT') {
        onDeleteClient(selectedContact.id);
      } else {
        onDeleteLead(selectedContact.id);
      }
      setSelectedContact(null);
    }
  };

  const handleInputChange = (key: string, value: any) => {
      setEditFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleCreateContact = (e: React.FormEvent) => {
    e.preventDefault();

    if (newContactType === 'CLIENT') {
      const newClient: Client = {
        id: Math.random().toString(36).substr(2, 9),
        name: newContactForm.name,
        company: newContactForm.company,
        email: newContactForm.email,
        phone: newContactForm.phone,
        originalAmount: newContactForm.originalAmount,
        currency: newContactForm.currency,
        monthlyFee: newContactForm.currency === 'UF' ? newContactForm.originalAmount * ufValue : newContactForm.originalAmount,
        isActive: true,
        billingSchedule: {},
        onboardingDate: newContactForm.onboardingDate
      };
      onAddClient(newClient);
    } else {
      const newLead: Lead = {
        id: Math.random().toString(36).substr(2, 9),
        contactName: newContactForm.name,
        companyName: newContactForm.company,
        email: newContactForm.email,
        serviceInterest: newContactForm.serviceInterest,
        estimatedValue: newContactForm.estimatedValue,
        status: LeadStatus.NEW,
        requirements: newContactForm.requirements,
        files: [],
        createdAt: new Date().toISOString()
      };
      onAddLead(newLead);
    }

    setIsNewContactModalOpen(false);
    setNewContactForm({
      name: '', company: '', email: '', phone: '',
      originalAmount: 0, currency: 'UF', onboardingDate: new Date().toISOString().split('T')[0],
      serviceInterest: ServiceType.SEO, estimatedValue: 0, requirements: ''
    });
  };

  // --- Detail Sidebar Content ---
  const renderDetailSidebar = () => {
      if (!selectedContact) return null;
      const { originalObject, type } = selectedContact;
      const client = type === 'CLIENT' ? originalObject as Client : null;
      const lead = type === 'LEAD' ? originalObject as Lead : null;

      const relatedProjects = type === 'CLIENT'
          ? projects.filter(p => p.clientId === selectedContact.id)
          : [];

      return (
          <div className="fixed inset-y-0 right-0 w-full sm:w-[520px] bg-white shadow-2xl z-50 transform transition-transform duration-300 overflow-y-auto border-l border-slate-200">
              <div className="p-6">
                  {/* Header Actions */}
                  <div className="flex items-start justify-between mb-6">
                      <div className="flex items-center gap-4">
                          <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold ${type === 'CLIENT' ? 'bg-indigo-100 text-indigo-600' : 'bg-amber-100 text-amber-600'}`}>
                              {selectedContact.name.charAt(0)}
                          </div>
                          <div>
                              {isEditing ? (
                                  <input
                                    className="text-xl font-bold text-slate-800 border-b border-indigo-300 focus:outline-none w-full"
                                    value={type === 'CLIENT' ? editFormData.name : editFormData.contactName}
                                    onChange={(e) => handleInputChange(type === 'CLIENT' ? 'name' : 'contactName', e.target.value)}
                                  />
                              ) : (
                                  <h2 className="text-xl font-bold text-slate-800">{selectedContact.name}</h2>
                              )}

                              {isEditing ? (
                                  <input
                                    className="text-sm text-slate-500 font-medium border-b border-indigo-300 focus:outline-none w-full mt-1"
                                    value={type === 'CLIENT' ? editFormData.company : editFormData.companyName}
                                    onChange={(e) => handleInputChange(type === 'CLIENT' ? 'company' : 'companyName', e.target.value)}
                                  />
                              ) : (
                                  <p className="text-sm text-slate-500 font-medium">{selectedContact.company}</p>
                              )}
                          </div>
                      </div>
                      <div className="flex items-center gap-2">
                          {!isEditing ? (
                              <>
                                <button onClick={() => setIsEditing(true)} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-full transition" title="Editar">
                                    <Pencil size={18} />
                                </button>
                                <button onClick={handleDeleteContact} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-full transition" title="Eliminar">
                                    <Trash2 size={18} />
                                </button>
                              </>
                          ) : (
                              <button onClick={handleSaveContact} className="p-2 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 transition shadow-md">
                                  <Save size={18} />
                              </button>
                          )}
                          <button onClick={() => setSelectedContact(null)} className="p-2 text-slate-400 hover:text-slate-600">
                              <X size={24} />
                          </button>
                      </div>
                  </div>

                  {/* Quick Stats */}
                  <div className="grid grid-cols-2 gap-4 mb-8">
                      <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                          <span className="text-xs text-slate-400 uppercase font-semibold">Tipo</span>
                          <div className={`font-bold ${type === 'CLIENT' ? 'text-indigo-600' : 'text-amber-600'}`}>
                              {type === 'CLIENT' ? 'Cliente' : 'Prospecto'}
                          </div>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                          <span className="text-xs text-slate-400 uppercase font-semibold">{type === 'CLIENT' ? 'LTV Estimado' : 'Valor Potencial'}</span>
                          <div className="font-bold text-slate-800">
                              {type === 'CLIENT' ? fmtMoney(selectedContact.ltv) : (
                                  isEditing ? (
                                      <input
                                        type="number"
                                        className="w-full bg-white border border-slate-300 rounded px-1 py-0.5 text-sm"
                                        value={editFormData.estimatedValue}
                                        onChange={(e) => handleInputChange('estimatedValue', Number(e.target.value))}
                                      />
                                  ) : fmtMoney((originalObject as Lead).estimatedValue)
                              )}
                          </div>
                      </div>
                  </div>

                  {/* Contact Info & Details */}
                  <div className="space-y-6 mb-8">
                      <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b pb-2 flex items-center gap-2">
                          <User size={16} /> Información Personal
                      </h3>
                      <div className="space-y-4">
                          <div className="grid grid-cols-1 gap-3 text-sm">
                              <div className="flex flex-col">
                                  <span className="text-xs text-slate-400 font-medium mb-1">Email</span>
                                  {isEditing ? (
                                      <input
                                        className="border p-1.5 rounded"
                                        value={editFormData.email}
                                        onChange={(e) => handleInputChange('email', e.target.value)}
                                      />
                                  ) : (
                                      <div className="flex items-center gap-2 text-slate-700">
                                          <Mail size={14} className="text-slate-400" /> {selectedContact.email}
                                      </div>
                                  )}
                              </div>

                              {type === 'CLIENT' && (
                                  <div className="flex flex-col">
                                      <span className="text-xs text-slate-400 font-medium mb-1">Teléfono</span>
                                      {isEditing ? (
                                          <input
                                            className="border p-1.5 rounded"
                                            value={editFormData.phone}
                                            onChange={(e) => handleInputChange('phone', e.target.value)}
                                          />
                                      ) : (
                                          <div className="flex items-center gap-2 text-slate-700">
                                              <Phone size={14} className="text-slate-400" /> {selectedContact.phone || '--'}
                                          </div>
                                      )}
                                  </div>
                              )}

                              {type === 'CLIENT' && (
                                  <div className="flex flex-col">
                                      <span className="text-xs text-slate-400 font-medium mb-1">Fecha de Inicio (Onboarding)</span>
                                      {isEditing ? (
                                          <input
                                            type="date"
                                            className="border p-1.5 rounded"
                                            value={editFormData.onboardingDate?.toString().split('T')[0]}
                                            onChange={(e) => handleInputChange('onboardingDate', e.target.value)}
                                          />
                                      ) : (
                                          <div className="flex items-center gap-2 text-slate-700">
                                              <Calendar size={14} className="text-slate-400" />
                                              {new Date((originalObject as Client).onboardingDate).toLocaleDateString()}
                                          </div>
                                      )}
                                  </div>
                              )}
                          </div>
                      </div>
                  </div>

                  {/* Financial Details (Only for Clients) */}
                  {type === 'CLIENT' && client && (
                      <div className="space-y-6 mb-8">
                          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b pb-2 flex items-center gap-2">
                              <DollarSign size={16} /> Configuración Facturación
                          </h3>
                          <div className="bg-indigo-50/50 p-4 rounded-lg border border-indigo-100">
                              <div className="grid grid-cols-2 gap-4">
                                  <div>
                                      <label className="text-xs text-indigo-600 font-semibold block mb-1">Monto Base</label>
                                      {isEditing ? (
                                          <input
                                            type="number"
                                            className="w-full border border-indigo-200 rounded p-1.5 text-sm"
                                            value={editFormData.originalAmount}
                                            onChange={(e) => handleInputChange('originalAmount', Number(e.target.value))}
                                          />
                                      ) : (
                                          <div className="text-lg font-bold text-indigo-900">{client.originalAmount}</div>
                                      )}
                                  </div>
                                  <div>
                                      <label className="text-xs text-indigo-600 font-semibold block mb-1">Moneda</label>
                                      {isEditing ? (
                                          <select
                                            className="w-full border border-indigo-200 rounded p-1.5 text-sm bg-white"
                                            value={editFormData.currency}
                                            onChange={(e) => handleInputChange('currency', e.target.value)}
                                          >
                                              <option value="CLP">CLP</option>
                                              <option value="UF">UF</option>
                                          </select>
                                      ) : (
                                          <div className="text-lg font-bold text-indigo-900">{client.currency}</div>
                                      )}
                                  </div>
                              </div>
                              <div className="mt-2 pt-2 border-t border-indigo-100 text-xs text-indigo-500 text-right">
                                  Valor actual en CLP: <span className="font-mono font-bold">{fmtMoney(client.currency === 'UF' ? client.originalAmount * ufValue : client.monthlyFee)}</span>
                              </div>
                          </div>

                          {/* PAYMENT HISTORY */}
                          <div className="space-y-3">
                              <h4 className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1">
                                  <History size={12} /> Historial (Últimos 6 meses)
                              </h4>
                              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden text-sm">
                                  {calculatePaymentHistory(client).map((item, idx) => (
                                      <div key={idx} className="flex justify-between p-2 border-b border-slate-100 last:border-0 hover:bg-slate-50">
                                          <div className="flex flex-col">
                                              <span className="font-medium text-slate-700 capitalize">{item.date}</span>
                                              <span className="text-[10px] text-slate-400">{item.status}</span>
                                          </div>
                                          <span className={`font-mono ${item.amount > 0 ? 'text-slate-700' : 'text-slate-300'}`}>
                                              {fmtMoney(item.amount)}
                                          </span>
                                      </div>
                                  ))}
                              </div>
                          </div>
                      </div>
                  )}

                  {/* History / Projects */}
                  <div className="space-y-4 mb-8">
                      <div className="flex items-center justify-between border-b pb-2">
                          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                              <Briefcase size={16} /> Historial de Proyectos
                          </h3>
                          {type === 'CLIENT' && (
                              <button className="text-xs text-indigo-600 hover:underline flex items-center gap-1">
                                  <Plus size={12} /> Nuevo Proyecto
                              </button>
                          )}
                      </div>

                      {relatedProjects.length > 0 ? (
                          <div className="space-y-3">
                              {relatedProjects.map(p => (
                                  <div key={p.id} className="p-3 bg-white border border-slate-200 rounded-lg shadow-sm hover:border-indigo-300 transition">
                                      <div className="flex justify-between items-start mb-1">
                                          <span className="font-medium text-slate-800 text-sm">{p.name}</span>
                                          <span className={`text-[10px] px-1.5 py-0.5 rounded uppercase font-bold ${p.status === 'Completado' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>{p.status}</span>
                                      </div>
                                      <div className="text-xs text-slate-500 flex justify-between">
                                          <span>{new Date(p.dueDate).toLocaleDateString()}</span>
                                          <span>{p.currency === 'UF' ? `${p.originalAmount} UF` : fmtMoney(p.budget)}</span>
                                      </div>
                                  </div>
                              ))}
                          </div>
                      ) : (
                          <div className="text-sm text-slate-400 italic">No hay proyectos registrados.</div>
                      )}
                  </div>

                  {/* Files (Simulated) */}
                  <div className="space-y-4">
                      <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b pb-2 flex items-center gap-2">
                          <Paperclip size={16} /> Archivos Adjuntos
                      </h3>
                       {type === 'LEAD' && (originalObject as Lead).files?.length > 0 ? (
                           <div className="space-y-2">
                               {(originalObject as Lead).files.map(f => (
                                   <div key={f.id} className="flex items-center gap-2 text-sm text-indigo-600 hover:underline cursor-pointer">
                                       <Paperclip size={14} /> {f.name}
                                   </div>
                               ))}
                           </div>
                       ) : (
                           <div className="text-sm text-slate-400 italic">Sin archivos adjuntos.</div>
                       )}

                       <button className="mt-2 w-full py-2 border-2 border-dashed border-slate-200 rounded-lg text-slate-400 text-sm hover:border-indigo-300 hover:text-indigo-500 transition">
                           + Subir Archivo
                       </button>
                  </div>

              </div>
          </div>
      );
  };

  // --- Modal para nuevo contacto ---
  const renderNewContactModal = () => {
    if (!isNewContactModalOpen) return null;

    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
          <div className="p-6 border-b border-slate-200">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <UserPlus size={24} className="text-indigo-600" />
                Nuevo Contacto
              </h2>
              <button onClick={() => setIsNewContactModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={24} />
              </button>
            </div>
          </div>

          <form onSubmit={handleCreateContact} className="p-6 space-y-6">
            {/* Tipo de contacto */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Tipo de Contacto</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setNewContactType('CLIENT')}
                  className={`p-4 rounded-lg border-2 text-center transition ${
                    newContactType === 'CLIENT'
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <Building size={24} className="mx-auto mb-2" />
                  <span className="font-semibold">Cliente</span>
                  <p className="text-xs text-slate-500 mt-1">Con facturación recurrente</p>
                </button>
                <button
                  type="button"
                  onClick={() => setNewContactType('LEAD')}
                  className={`p-4 rounded-lg border-2 text-center transition ${
                    newContactType === 'LEAD'
                      ? 'border-amber-500 bg-amber-50 text-amber-700'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <User size={24} className="mx-auto mb-2" />
                  <span className="font-semibold">Prospecto</span>
                  <p className="text-xs text-slate-500 mt-1">Lead en pipeline</p>
                </button>
              </div>
            </div>

            {/* Campos comunes */}
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-sm font-medium text-slate-700 mb-1">Nombre Contacto *</label>
                <input
                  type="text"
                  required
                  className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  value={newContactForm.name}
                  onChange={(e) => setNewContactForm(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Juan Pérez"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-sm font-medium text-slate-700 mb-1">Empresa *</label>
                <input
                  type="text"
                  required
                  className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  value={newContactForm.company}
                  onChange={(e) => setNewContactForm(prev => ({ ...prev, company: e.target.value }))}
                  placeholder="Empresa SpA"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  value={newContactForm.email}
                  onChange={(e) => setNewContactForm(prev => ({ ...prev, email: e.target.value }))}
                  placeholder="contacto@empresa.cl"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-sm font-medium text-slate-700 mb-1">Teléfono</label>
                <input
                  type="tel"
                  className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  value={newContactForm.phone}
                  onChange={(e) => setNewContactForm(prev => ({ ...prev, phone: e.target.value }))}
                  placeholder="+56 9 1234 5678"
                />
              </div>
            </div>

            {/* Campos específicos para Cliente */}
            {newContactType === 'CLIENT' && (
              <div className="bg-indigo-50 p-4 rounded-lg space-y-4">
                <h3 className="font-semibold text-indigo-800 text-sm">Configuración de Facturación</h3>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-indigo-700 mb-1">Monto Mensual</label>
                    <input
                      type="number"
                      className="w-full border border-indigo-200 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      value={newContactForm.originalAmount}
                      onChange={(e) => setNewContactForm(prev => ({ ...prev, originalAmount: Number(e.target.value) }))}
                      placeholder="50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-indigo-700 mb-1">Moneda</label>
                    <select
                      className="w-full border border-indigo-200 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white"
                      value={newContactForm.currency}
                      onChange={(e) => setNewContactForm(prev => ({ ...prev, currency: e.target.value as Currency }))}
                    >
                      <option value="UF">UF</option>
                      <option value="CLP">CLP</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-indigo-700 mb-1">Fecha Inicio</label>
                    <input
                      type="date"
                      className="w-full border border-indigo-200 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      value={newContactForm.onboardingDate}
                      onChange={(e) => setNewContactForm(prev => ({ ...prev, onboardingDate: e.target.value }))}
                    />
                  </div>
                </div>
                {newContactForm.onboardingDate && new Date(newContactForm.onboardingDate).getDate() > 1 && (
                  <div className="bg-amber-100 text-amber-800 text-xs p-2 rounded flex items-center gap-2">
                    <Clock size={14} />
                    El primer mes se prorrateará automáticamente desde el día {new Date(newContactForm.onboardingDate).getDate()}
                  </div>
                )}
                <div className="text-xs text-indigo-600 text-right">
                  Equivalente: {fmtMoney(newContactForm.currency === 'UF' ? newContactForm.originalAmount * ufValue : newContactForm.originalAmount)} CLP/mes
                </div>
              </div>
            )}

            {/* Campos específicos para Lead */}
            {newContactType === 'LEAD' && (
              <div className="bg-amber-50 p-4 rounded-lg space-y-4">
                <h3 className="font-semibold text-amber-800 text-sm">Información del Prospecto</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-amber-700 mb-1">Servicio de Interés</label>
                    <select
                      className="w-full border border-amber-200 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-none bg-white"
                      value={newContactForm.serviceInterest}
                      onChange={(e) => setNewContactForm(prev => ({ ...prev, serviceInterest: e.target.value as ServiceType }))}
                    >
                      {Object.values(ServiceType).map(st => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-amber-700 mb-1">Valor Estimado (CLP)</label>
                    <input
                      type="number"
                      className="w-full border border-amber-200 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                      value={newContactForm.estimatedValue}
                      onChange={(e) => setNewContactForm(prev => ({ ...prev, estimatedValue: Number(e.target.value) }))}
                      placeholder="1500000"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-amber-700 mb-1">Requerimientos</label>
                  <textarea
                    className="w-full border border-amber-200 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    rows={3}
                    value={newContactForm.requirements}
                    onChange={(e) => setNewContactForm(prev => ({ ...prev, requirements: e.target.value }))}
                    placeholder="Describe qué está buscando el prospecto..."
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsNewContactModalOpen(false)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition flex items-center gap-2"
              >
                <Plus size={18} />
                Crear {newContactType === 'CLIENT' ? 'Cliente' : 'Prospecto'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col relative">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
        <div>
            <h2 className="text-2xl font-bold text-slate-800">Directorio de Contactos</h2>
            <p className="text-sm text-slate-500">Base de datos centralizada de clientes y prospectos.</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={18} />
              <input
                  type="text"
                  placeholder="Buscar por nombre, empresa o email..."
                  className="pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none w-full sm:w-80"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
              />
          </div>
          <button
            onClick={() => setIsNewContactModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition whitespace-nowrap"
          >
            <UserPlus size={18} />
            Nuevo Contacto
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex-1 overflow-hidden flex flex-col">
          <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                      <tr>
                          <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Nombre</th>
                          <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Empresa</th>
                          <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Tipo</th>
                          <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Estado</th>
                          <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Valor Histórico (LTV)</th>
                          <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider"></th>
                      </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 overflow-y-auto">
                      {filteredContacts.map(contact => (
                          <tr
                            key={`${contact.type}-${contact.id}`}
                            className="hover:bg-slate-50 transition cursor-pointer group"
                            onClick={() => setSelectedContact(contact)}
                          >
                              <td className="px-6 py-4">
                                  <div className="flex items-center gap-3">
                                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white ${contact.type === 'CLIENT' ? 'bg-indigo-400' : 'bg-amber-400'}`}>
                                          {contact.name.charAt(0)}
                                      </div>
                                      <div>
                                          <div className="font-semibold text-slate-800">{contact.name}</div>
                                          <div className="text-xs text-slate-500">{contact.email}</div>
                                      </div>
                                  </div>
                              </td>
                              <td className="px-6 py-4 text-sm text-slate-600 font-medium">
                                  {contact.company}
                              </td>
                              <td className="px-6 py-4">
                                  <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wide ${contact.type === 'CLIENT' ? 'bg-indigo-50 text-indigo-700 border border-indigo-100' : 'bg-amber-50 text-amber-700 border border-amber-100'}`}>
                                      {contact.type === 'CLIENT' ? 'Cliente' : 'Prospecto'}
                                  </span>
                              </td>
                              <td className="px-6 py-4">
                                   <div className="flex items-center gap-2">
                                       <div className={`w-2 h-2 rounded-full ${contact.status.includes('Activo') || contact.status === 'Ganado' ? 'bg-emerald-500' : 'bg-slate-300'}`}></div>
                                       <span className="text-sm text-slate-600">{contact.status}</span>
                                   </div>
                              </td>
                              <td className="px-6 py-4 text-right">
                                  {contact.ltv > 0 ? (
                                      <span className="font-mono font-medium text-slate-700">{fmtMoney(contact.ltv)}</span>
                                  ) : (
                                      <span className="text-xs text-slate-400">-</span>
                                  )}
                              </td>
                              <td className="px-6 py-4 text-right text-slate-400">
                                  <ExternalLink size={16} className="opacity-0 group-hover:opacity-100 transition inline-block text-indigo-600" />
                              </td>
                          </tr>
                      ))}
                      {filteredContacts.length === 0 && (
                          <tr>
                              <td colSpan={6} className="p-8 text-center text-slate-400 italic">
                                  No se encontraron contactos. <button onClick={() => setIsNewContactModalOpen(true)} className="text-indigo-600 hover:underline">Crear el primero</button>
                              </td>
                          </tr>
                      )}
                  </tbody>
              </table>
          </div>
      </div>

      {/* Slide-over Overlay */}
      {selectedContact && (
          <div className="fixed inset-0 bg-black/20 z-40" onClick={() => setSelectedContact(null)}></div>
      )}

      {/* Detail Panel */}
      {renderDetailSidebar()}

      {/* New Contact Modal */}
      {renderNewContactModal()}

    </div>
  );
};
