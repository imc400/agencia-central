
import React, { useState } from 'react';
import { Lead, LeadStatus, ServiceType, Client, Currency } from '../types';
import { Plus, MoreHorizontal, DollarSign, Calendar, Paperclip, MessageSquare, Bot, FileText, Download, XCircle, List, LayoutDashboard, Search, Building, User, ChevronDown, Loader2, Trash2 } from 'lucide-react';
import { generateClientEmail } from '../services/geminiService';
import * as api from '../services/api';

interface LeadPipelineProps {
  leads: Lead[];
  clients: Client[];
  ufValue: number;
  onAddLead: (lead: Lead) => void;
  onUpdateLead: (lead: Lead) => void;
  onDeleteLead: (id: string) => void;
}

export const LeadPipeline: React.FC<LeadPipelineProps> = ({ leads, clients, ufValue, onAddLead, onUpdateLead, onDeleteLead }) => {
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [searchTerm, setSearchTerm] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState<'new_lead' | 'existing_client'>('new_lead');
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [emailDraft, setEmailDraft] = useState<{content: string, leadId: string} | null>(null);
  const [loadingEmail, setLoadingEmail] = useState(false);

  // Selector de tipo de oportunidad
  const [showTypeSelector, setShowTypeSelector] = useState(false);

  // Form State
  const [formData, setFormData] = useState<Partial<Lead>>({
    companyName: '',
    contactName: '',
    email: '',
    serviceInterest: ServiceType.SEO,
    estimatedValue: 0,
    originalAmount: 0,
    currency: 'UF' as Currency,
    status: LeadStatus.NEW,
    requirements: '',
    files: []
  });

  // Para oportunidad de cliente existente
  const [selectedClientId, setSelectedClientId] = useState<string>('');

  const columns = Object.values(LeadStatus);

  const getStatusColor = (status: LeadStatus) => {
    switch (status) {
      case LeadStatus.NEW: return 'bg-slate-50 border-slate-200';
      case LeadStatus.CONTACTED: return 'bg-blue-50 border-blue-200';
      case LeadStatus.PROPOSAL: return 'bg-purple-50 border-purple-200';
      case LeadStatus.NEGOTIATION: return 'bg-amber-50 border-amber-200';
      case LeadStatus.WON: return 'bg-emerald-50 border-emerald-200';
      case LeadStatus.LOST: return 'bg-red-50 border-red-200';
      default: return 'bg-gray-50';
    }
  };

  const getStatusBadgeClass = (status: LeadStatus) => {
      switch (status) {
        case LeadStatus.NEW: return 'bg-slate-100 text-slate-700';
        case LeadStatus.CONTACTED: return 'bg-blue-100 text-blue-700';
        case LeadStatus.PROPOSAL: return 'bg-purple-100 text-purple-700';
        case LeadStatus.NEGOTIATION: return 'bg-amber-100 text-amber-700';
        case LeadStatus.WON: return 'bg-emerald-100 text-emerald-700';
        case LeadStatus.LOST: return 'bg-red-100 text-red-700';
        default: return 'bg-gray-100';
      }
  };

  const handleOpenNewOpportunity = (type: 'new_lead' | 'existing_client') => {
    setModalType(type);
    setEditingLead(null);
    setSelectedClientId('');
    setFormData({
      companyName: '',
      contactName: '',
      email: '',
      serviceInterest: ServiceType.WEB_DEV,
      estimatedValue: 0,
      originalAmount: 0,
      currency: 'UF' as Currency,
      status: LeadStatus.PROPOSAL, // Por defecto en Propuesta para oportunidades
      requirements: '',
      files: []
    });
    setShowTypeSelector(false);
    setIsModalOpen(true);
  };

  const handleOpenModal = (lead?: Lead) => {
    if (lead) {
        setEditingLead(lead);
        setFormData(lead);
        setModalType('new_lead'); // Editing mode
        setIsModalOpen(true); // Abrir el modal
    } else {
        setShowTypeSelector(true);
    }
  };

  const handleSelectClient = (clientId: string) => {
    const client = clients.find(c => c.id === clientId);
    if (client) {
      setSelectedClientId(clientId);
      setFormData(prev => ({
        ...prev,
        companyName: client.company,
        contactName: client.name,
        email: client.email
      }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();

      const originalAmount = formData.originalAmount || 0;
      const currency = formData.currency || 'CLP';
      const estimatedValue = currency === 'UF' ? originalAmount * ufValue : originalAmount;

      if (editingLead) {
          onUpdateLead({
            ...editingLead,
            ...formData,
            originalAmount,
            currency,
            estimatedValue
          } as Lead);
      } else {
          const newLead: Lead = {
              id: Math.random().toString(36).substr(2, 9),
              createdAt: new Date().toISOString(),
              files: formData.files || [],
              companyName: formData.companyName || '',
              contactName: formData.contactName || '',
              email: formData.email || '',
              serviceInterest: formData.serviceInterest || ServiceType.SEO,
              originalAmount,
              currency,
              estimatedValue,
              status: formData.status || LeadStatus.NEW,
              requirements: formData.requirements || '',
              clientId: modalType === 'existing_client' ? selectedClientId : undefined
          };

          onAddLead(newLead);
      }
      setIsModalOpen(false);
  };

  const handleDragStart = (e: React.DragEvent, leadId: string) => {
      e.dataTransfer.setData('leadId', leadId);
  };

  const handleDrop = (e: React.DragEvent, status: LeadStatus) => {
      e.preventDefault();
      const leadId = e.dataTransfer.getData('leadId');
      const lead = leads.find(l => l.id === leadId);
      if (lead && lead.status !== status) {
          onUpdateLead({ ...lead, status });
      }
  };

  const handleGenerateSalesEmail = async (lead: Lead) => {
      setLoadingEmail(true);
      const draft = await generateClientEmail(lead.contactName, lead.status, 'formal', 'sales');
      setEmailDraft({ content: draft, leadId: lead.id });
      setLoadingEmail(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
          const file = e.target.files[0];
          setUploadingFile(true);

          try {
              const uploadedFile = await api.uploadFile(file);
              const newFile = {
                  id: uploadedFile.id,
                  name: uploadedFile.name,
                  url: uploadedFile.url,
                  type: uploadedFile.type
              };
              setFormData(prev => ({
                  ...prev,
                  files: [...(prev.files || []), newFile]
              }));
          } catch (error) {
              console.error('Error uploading file:', error);
              alert('Error al subir el archivo');
          } finally {
              setUploadingFile(false);
          }
      }
  };

  const handleRemoveFile = (fileId: string) => {
      setFormData(prev => ({
          ...prev,
          files: (prev.files || []).filter(f => f.id !== fileId)
      }));
  };

  // Detectar si un lead es de cliente existente
  const isFromExistingClient = (lead: Lead) => {
    return lead.clientId || lead.requirements?.includes('[Cliente existente:');
  };

  // Formatear valor con moneda
  const formatValue = (lead: Lead) => {
    const amount = lead.originalAmount || lead.estimatedValue || 0;
    const currency = lead.currency || 'CLP';
    if (currency === 'UF') {
      return `${amount} UF`;
    }
    return `$${amount.toLocaleString()}`;
  };

  const filteredLeads = leads.filter(l =>
    l.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    l.contactName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="h-full flex flex-col">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
        <div>
            <h2 className="text-2xl font-bold text-slate-800">Pipeline de Ventas</h2>
            <p className="text-sm text-slate-500">Gestiona tus prospectos y oportunidades de venta</p>
        </div>

        <div className="flex items-center gap-2">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={16} />
                <input
                    type="text"
                    placeholder="Buscar..."
                    className="pl-9 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none w-48 text-sm"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>

            <div className="flex bg-white rounded-lg border border-slate-200 p-1">
                <button
                    onClick={() => setViewMode('board')}
                    className={`p-2 rounded ${viewMode === 'board' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
                    title="Vista Tablero"
                >
                    <LayoutDashboard size={18} />
                </button>
                <button
                    onClick={() => setViewMode('list')}
                    className={`p-2 rounded ${viewMode === 'list' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
                    title="Vista Lista"
                >
                    <List size={18} />
                </button>
            </div>

            {/* Dropdown para nuevo */}
            <div className="relative">
              <button
                  onClick={() => setShowTypeSelector(!showTypeSelector)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition"
              >
                  <Plus size={18} /> Nueva Oportunidad <ChevronDown size={16} />
              </button>

              {showTypeSelector && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-xl border border-slate-200 z-50 overflow-hidden">
                  <button
                    onClick={() => handleOpenNewOpportunity('existing_client')}
                    className="w-full px-4 py-3 text-left hover:bg-indigo-50 flex items-center gap-3 border-b border-slate-100"
                  >
                    <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
                      <Building size={20} className="text-indigo-600" />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-800">Cliente Existente</div>
                      <div className="text-xs text-slate-500">Cotización para cliente actual</div>
                    </div>
                  </button>
                  <button
                    onClick={() => handleOpenNewOpportunity('new_lead')}
                    className="w-full px-4 py-3 text-left hover:bg-amber-50 flex items-center gap-3"
                  >
                    <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                      <User size={20} className="text-amber-600" />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-800">Nuevo Prospecto</div>
                      <div className="text-xs text-slate-500">Lead que aún no es cliente</div>
                    </div>
                  </button>
                </div>
              )}
            </div>
        </div>
      </div>

      {/* Click outside to close dropdown */}
      {showTypeSelector && (
        <div className="fixed inset-0 z-40" onClick={() => setShowTypeSelector(false)} />
      )}

      {viewMode === 'board' ? (
        <div className="flex-1 overflow-x-auto pb-4">
            <div className="flex gap-6 min-w-[1200px] h-full">
                {columns.map(status => (
                    <div
                        key={status}
                        className={`flex-1 min-w-[280px] rounded-xl flex flex-col ${getStatusColor(status)} border-t-4`}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => handleDrop(e, status)}
                    >
                        <div className="p-3 font-semibold text-slate-700 flex justify-between items-center text-sm uppercase tracking-wide">
                            {status}
                            <span className="text-xs bg-white/50 px-2 py-1 rounded-full text-slate-500">
                                {filteredLeads.filter(l => l.status === status).length}
                            </span>
                        </div>
                        <div className="p-2 space-y-3 overflow-y-auto flex-1 custom-scrollbar">
                            {filteredLeads.filter(l => l.status === status).map(lead => (
                                    <div
                                        key={lead.id}
                                        draggable
                                        onDragStart={(e) => handleDragStart(e, lead.id)}
                                        className="bg-white p-4 rounded-lg shadow-sm border border-slate-100 hover:shadow-md transition cursor-grab active:cursor-grabbing group relative flex flex-col gap-2"
                                    >
                                        <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition">
                                            <button onClick={() => handleOpenModal(lead)} className="p-1 text-slate-300 hover:text-indigo-600">
                                                <MoreHorizontal size={16} />
                                            </button>
                                            <button
                                                onClick={() => { if (window.confirm('¿Eliminar esta oportunidad?')) onDeleteLead(lead.id); }}
                                                className="p-1 text-slate-300 hover:text-red-500"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>

                                        <div>
                                            <div className="flex items-center gap-2">
                                              <h4 className="font-semibold text-slate-800 leading-tight">{lead.companyName}</h4>
                                              {isFromExistingClient(lead) && (
                                                <span className="text-[10px] px-1.5 py-0.5 bg-indigo-100 text-indigo-700 rounded font-medium">CLIENTE</span>
                                              )}
                                            </div>
                                            <p className="text-xs text-slate-500">{lead.contactName}</p>
                                        </div>

                                        <div className="flex flex-wrap gap-2 mt-1">
                                            <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                                {lead.serviceInterest}
                                            </span>
                                        </div>

                                        {lead.files.length > 0 && (
                                            <div className="flex items-center gap-1 text-xs text-blue-600 bg-blue-50 p-1 rounded w-fit">
                                                <Paperclip size={10} /> {lead.files.length} archivos
                                            </div>
                                        )}

                                        <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-50">
                                            <div className="flex items-center gap-1 text-emerald-600 font-medium text-sm">
                                                <DollarSign size={14} /> {formatValue(lead)}
                                            </div>
                                            <button
                                            onClick={() => handleGenerateSalesEmail(lead)}
                                            className="text-xs text-slate-400 hover:text-indigo-600"
                                            title="Generar Email Seguimiento"
                                            >
                                            <MessageSquare size={14} />
                                        </button>
                                        </div>
                                    </div>
                                )
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
      ) : (
        /* List View (Table) */
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
             <div className="overflow-x-auto">
                 <table className="w-full text-left border-collapse">
                     <thead>
                         <tr className="bg-slate-50 border-b border-slate-200">
                             <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Empresa / Contacto</th>
                             <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Tipo</th>
                             <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Estado</th>
                             <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Servicio</th>
                             <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Valor Estimado</th>
                             <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Fecha</th>
                             <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Acciones</th>
                         </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-100">
                         {filteredLeads.map(lead => (
                             <tr key={lead.id} className="hover:bg-slate-50 transition group">
                                 <td className="px-6 py-4">
                                     <div className="font-semibold text-slate-800">{lead.companyName}</div>
                                     <div className="text-xs text-slate-500">{lead.contactName} {lead.email && `• ${lead.email}`}</div>
                                 </td>
                                 <td className="px-6 py-4">
                                   {isFromExistingClient(lead) ? (
                                     <span className="px-2 py-1 rounded text-xs font-semibold bg-indigo-100 text-indigo-700">CLIENTE</span>
                                   ) : (
                                     <span className="px-2 py-1 rounded text-xs font-semibold bg-amber-100 text-amber-700">PROSPECTO</span>
                                   )}
                                 </td>
                                 <td className="px-6 py-4">
                                     <span className={`px-2 py-1 rounded text-xs font-semibold uppercase tracking-wide ${getStatusBadgeClass(lead.status)}`}>
                                         {lead.status}
                                     </span>
                                 </td>
                                 <td className="px-6 py-4 text-sm text-slate-600">{lead.serviceInterest}</td>
                                 <td className="px-6 py-4 text-sm font-bold text-slate-700">
                                     {formatValue(lead)}
                                 </td>
                                 <td className="px-6 py-4 text-sm text-slate-500">
                                     {new Date(lead.createdAt).toLocaleDateString()}
                                 </td>
                                 <td className="px-6 py-4 text-right">
                                    <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition">
                                         <button
                                            onClick={() => handleGenerateSalesEmail(lead)}
                                            className="p-2 bg-indigo-50 text-indigo-600 rounded hover:bg-indigo-100"
                                            title="Generar Email"
                                         >
                                             <MessageSquare size={16} />
                                         </button>
                                         <button
                                            onClick={() => handleOpenModal(lead)}
                                            className="p-2 bg-slate-100 text-slate-600 rounded hover:bg-slate-200"
                                         >
                                             <MoreHorizontal size={16} />
                                         </button>
                                         <button
                                            onClick={() => { if (window.confirm('¿Eliminar esta oportunidad?')) onDeleteLead(lead.id); }}
                                            className="p-2 bg-red-50 text-red-500 rounded hover:bg-red-100"
                                         >
                                             <Trash2 size={16} />
                                         </button>
                                    </div>
                                 </td>
                             </tr>
                         ))}
                         {filteredLeads.length === 0 && (
                             <tr>
                                 <td colSpan={7} className="px-6 py-8 text-center text-slate-400 italic">
                                     No se encontraron oportunidades.
                                 </td>
                             </tr>
                         )}
                     </tbody>
                 </table>
             </div>
        </div>
      )}

      {/* Edit/Create Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full p-6 animate-fade-in flex flex-col md:flex-row gap-6 max-h-[90vh] overflow-y-auto">

            {/* Left Column: Info */}
            <div className="flex-1 space-y-4">
                <div className="flex items-center gap-3 mb-4 border-b pb-3">
                  {modalType === 'existing_client' ? (
                    <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
                      <Building size={20} className="text-indigo-600" />
                    </div>
                  ) : (
                    <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                      <User size={20} className="text-amber-600" />
                    </div>
                  )}
                  <div>
                    <h3 className="text-xl font-bold text-slate-800">
                      {editingLead ? 'Editar Oportunidad' : (modalType === 'existing_client' ? 'Nueva Oportunidad - Cliente' : 'Nuevo Prospecto')}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {modalType === 'existing_client' ? 'Cotización para un cliente existente' : 'Nuevo lead en el pipeline'}
                    </p>
                  </div>
                </div>

                <form id="leadForm" onSubmit={handleSubmit} className="space-y-4">
                    {/* Selector de cliente existente */}
                    {modalType === 'existing_client' && !editingLead && (
                      <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-100">
                        <label className="block text-xs font-semibold text-indigo-700 mb-2">Seleccionar Cliente</label>
                        <select
                          required
                          className="w-full border border-indigo-200 p-2.5 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
                          value={selectedClientId}
                          onChange={(e) => handleSelectClient(e.target.value)}
                        >
                          <option value="">-- Selecciona un cliente --</option>
                          {clients.filter(c => c.isActive).map(client => (
                            <option key={client.id} value={client.id}>
                              {client.company} - {client.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                             <label className="block text-xs font-medium text-slate-700 mb-1">Empresa</label>
                             <input
                               required
                               type="text"
                               className={`w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500 ${modalType === 'existing_client' && selectedClientId ? 'bg-slate-50' : ''}`}
                               value={formData.companyName}
                               onChange={e => setFormData({...formData, companyName: e.target.value})}
                               readOnly={modalType === 'existing_client' && !!selectedClientId}
                             />
                        </div>
                         <div>
                             <label className="block text-xs font-medium text-slate-700 mb-1">Contacto Principal</label>
                             <input
                               required
                               type="text"
                               className={`w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500 ${modalType === 'existing_client' && selectedClientId ? 'bg-slate-50' : ''}`}
                               value={formData.contactName}
                               onChange={e => setFormData({...formData, contactName: e.target.value})}
                               readOnly={modalType === 'existing_client' && !!selectedClientId}
                             />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                         <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                            <input
                              type="email"
                              className={`w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500 ${modalType === 'existing_client' && selectedClientId ? 'bg-slate-50' : ''}`}
                              value={formData.email}
                              onChange={e => setFormData({...formData, email: e.target.value})}
                              readOnly={modalType === 'existing_client' && !!selectedClientId}
                            />
                         </div>
                         <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">Servicio / Producto</label>
                            <select required className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500" value={formData.serviceInterest} onChange={e => setFormData({...formData, serviceInterest: e.target.value as ServiceType})}>
                                {Object.values(ServiceType).map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                         </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                         <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">Valor Estimado</label>
                            <div className="flex gap-2">
                              <input
                                type="number"
                                className="flex-1 border p-2 rounded focus:ring-2 focus:ring-indigo-500"
                                value={formData.originalAmount || ''}
                                onChange={e => setFormData({...formData, originalAmount: Number(e.target.value)})}
                                placeholder="Monto"
                              />
                              <select
                                className="w-24 border p-2 rounded focus:ring-2 focus:ring-indigo-500 font-medium"
                                value={formData.currency || 'UF'}
                                onChange={e => setFormData({...formData, currency: e.target.value as Currency})}
                              >
                                <option value="UF">UF</option>
                                <option value="CLP">CLP</option>
                              </select>
                            </div>
                            {formData.currency === 'UF' && formData.originalAmount ? (
                              <p className="text-xs text-slate-500 mt-1">
                                ≈ ${((formData.originalAmount || 0) * ufValue).toLocaleString()} CLP
                              </p>
                            ) : null}
                         </div>
                         <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">Etapa</label>
                            <select required className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500" value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as LeadStatus})}>
                                {Object.values(LeadStatus).map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                         </div>
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Descripción / Notas</label>
                        <textarea
                            placeholder="Describe la oportunidad, requerimientos del cliente..."
                            className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500 h-32 text-sm"
                            value={formData.requirements}
                            onChange={e => setFormData({...formData, requirements: e.target.value})}
                        />
                    </div>
                </form>
            </div>

            {/* Right Column: Files & Actions */}
            <div className="md:w-1/3 space-y-6 border-l pl-0 md:pl-6 pt-6 md:pt-0 border-slate-100">
                 <div>
                    <h4 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                        <FileText size={16} /> Cotizaciones & Archivos
                    </h4>

                    <div className="space-y-2 mb-4">
                        {formData.files?.map(f => (
                            <div key={f.id} className="flex items-center justify-between p-2 bg-slate-50 rounded border border-slate-200 text-sm">
                                <div className="flex items-center gap-2 overflow-hidden flex-1">
                                    <FileText size={14} className="text-red-500 flex-shrink-0" />
                                    <span className="truncate text-slate-600">{f.name}</span>
                                </div>
                                <div className="flex items-center gap-1">
                                    <a
                                      href={api.getFileUrl(f.url?.replace('/api/uploads/', '') || f.id)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-1 text-slate-400 hover:text-indigo-600"
                                      title="Descargar"
                                    >
                                      <Download size={14} />
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveFile(f.id)}
                                      className="p-1 text-slate-400 hover:text-red-600"
                                      title="Quitar"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                </div>
                            </div>
                        ))}
                        {(!formData.files || formData.files.length === 0) && (
                            <div className="text-xs text-slate-400 italic text-center py-4 bg-slate-50 rounded border border-dashed border-slate-200">
                                Sin archivos adjuntos
                            </div>
                        )}
                    </div>

                    <label className={`block w-full text-center py-2 px-4 border-2 border-dashed rounded-lg transition text-sm font-medium ${uploadingFile ? 'border-slate-300 text-slate-400 cursor-wait' : 'border-indigo-200 text-indigo-600 hover:bg-indigo-50 cursor-pointer'}`}>
                        <input type="file" className="hidden" onChange={handleFileUpload} disabled={uploadingFile} accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" />
                        {uploadingFile ? (
                          <span className="flex items-center justify-center gap-2">
                            <Loader2 size={16} className="animate-spin" /> Subiendo...
                          </span>
                        ) : (
                          'Subir Cotización (PDF)'
                        )}
                    </label>
                 </div>

                 <div className="pt-6 border-t border-slate-100">
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded text-sm">Cancelar</button>
                        <button type="submit" form="leadForm" className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 text-sm">
                          {editingLead ? 'Guardar Cambios' : 'Crear Oportunidad'}
                        </button>
                    </div>
                 </div>
            </div>

          </div>
        </div>
      )}

      {/* Email Draft Modal */}
      {(emailDraft || loadingEmail) && (
           <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
               <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 animate-fade-in relative">
                   <button onClick={() => setEmailDraft(null)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600"><XCircle size={20}/></button>
                   <h3 className="text-lg font-bold mb-2 text-slate-800 flex items-center gap-2">
                       <Bot size={20} className="text-purple-600" /> Asistente de Ventas
                   </h3>
                   {loadingEmail ? (
                       <div className="py-8 text-center text-slate-500">Redactando correo persuasivo...</div>
                   ) : (
                       <>
                        <p className="text-xs text-slate-500 mb-3">Borrador sugerido para el siguiente paso en el pipeline.</p>
                        <textarea
                            className="w-full h-40 p-3 border rounded-lg bg-slate-50 text-sm focus:ring-2 focus:ring-indigo-500"
                            value={emailDraft?.content}
                            onChange={(e) => setEmailDraft(prev => prev ? {...prev, content: e.target.value} : null)}
                        ></textarea>
                        <div className="flex justify-end mt-4">
                            <button onClick={() => { navigator.clipboard.writeText(emailDraft?.content || ''); alert('Correo copiado al portapapeles'); setEmailDraft(null); }} className="px-4 py-2 bg-indigo-600 text-white rounded text-sm hover:bg-indigo-700">Copiar</button>
                        </div>
                       </>
                   )}
               </div>
           </div>
      )}
    </div>
  );
};
