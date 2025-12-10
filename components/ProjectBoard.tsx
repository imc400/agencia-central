
import React, { useState } from 'react';
import { Project, ProjectStatus, TeamMember, Client, ServiceType, Currency, ProjectPayment, PaymentStatus } from '../types';
import { Plus, MoreHorizontal, Calendar, Paperclip, CheckSquare, MessageSquare, XCircle, Bot, DollarSign, Trash2, CreditCard, Check, Clock, FileText } from 'lucide-react';
import { generateClientEmail } from '../services/geminiService';

interface ProjectBoardProps {
  projects: Project[];
  clients: Client[];
  team: TeamMember[];
  ufValue: number;
  onAddProject: (project: Project) => void;
  onUpdateProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => void;
}

export const ProjectBoard: React.FC<ProjectBoardProps> = ({ projects, clients, team, ufValue, onAddProject, onUpdateProject, onDeleteProject }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [emailDraft, setEmailDraft] = useState<{content: string, projectId: string} | null>(null);
  const [loadingEmail, setLoadingEmail] = useState(false);

  // Form State
  const [formData, setFormData] = useState<Partial<Project>>({
    name: '',
    clientId: '',
    serviceType: ServiceType.SEO,
    ownerId: '',
    status: ProjectStatus.PLANNING,
    startDate: '',
    dueDate: '',
    description: '',
    originalAmount: 0,
    currency: 'CLP',
    payments: []
  });

  // Payment split configuration
  const [paymentSplit, setPaymentSplit] = useState<{first: number, second: number}>({ first: 50, second: 50 });
  const [firstPaymentDate, setFirstPaymentDate] = useState('');
  const [secondPaymentDate, setSecondPaymentDate] = useState('');

  const columns = Object.values(ProjectStatus);

  const getStatusColor = (status: ProjectStatus) => {
    switch (status) {
      case ProjectStatus.PLANNING: return 'bg-slate-100 border-slate-200';
      case ProjectStatus.IN_PROGRESS: return 'bg-blue-50 border-blue-200';
      case ProjectStatus.REVIEW: return 'bg-yellow-50 border-yellow-200';
      case ProjectStatus.COMPLETED: return 'bg-emerald-50 border-emerald-200';
      default: return 'bg-gray-50';
    }
  };

  const handleOpenModal = (project?: Project) => {
    if (project) {
        setEditingProject(project);
        setFormData(project);
        // Load existing payment split
        if (project.payments && project.payments.length >= 2) {
          setPaymentSplit({ first: project.payments[0].percentage, second: project.payments[1].percentage });
          setFirstPaymentDate(project.payments[0].dueDate);
          setSecondPaymentDate(project.payments[1].dueDate);
        } else {
          setPaymentSplit({ first: 50, second: 50 });
          setFirstPaymentDate(project.startDate || '');
          setSecondPaymentDate(project.dueDate || '');
        }
    } else {
        setEditingProject(null);
        const today = new Date().toISOString().split('T')[0];
        setFormData({
             name: '',
             clientId: clients[0]?.id || '',
             serviceType: ServiceType.SEO,
             ownerId: team[0]?.id || '',
             status: ProjectStatus.PLANNING,
             startDate: today,
             dueDate: today,
             description: '',
             originalAmount: 0,
             currency: 'CLP',
             payments: []
        });
        setPaymentSplit({ first: 50, second: 50 });
        setFirstPaymentDate(today);
        setSecondPaymentDate(today);
    }
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();

      const originalAmount = Number(formData.originalAmount || 0);
      const budget = formData.currency === 'UF' ? originalAmount * ufValue : originalAmount;

      // Build payments array
      const payments: ProjectPayment[] = [
        {
          percentage: paymentSplit.first,
          amount: budget * (paymentSplit.first / 100),
          originalAmount: originalAmount * (paymentSplit.first / 100),
          dueDate: firstPaymentDate,
          status: editingProject?.payments?.[0]?.status || 'PENDING'
        },
        {
          percentage: paymentSplit.second,
          amount: budget * (paymentSplit.second / 100),
          originalAmount: originalAmount * (paymentSplit.second / 100),
          dueDate: secondPaymentDate,
          status: editingProject?.payments?.[1]?.status || 'PENDING'
        }
      ];

      if (editingProject) {
          onUpdateProject({ ...editingProject, ...formData, budget, payments } as Project);
      } else {
          onAddProject({
              id: Math.random().toString(36).substr(2, 9),
              files: [],
              budget,
              payments,
              ...formData as Project
          });
      }
      setIsModalOpen(false);
  };

  // Toggle payment status
  const handleTogglePaymentStatus = (project: Project, paymentIndex: number) => {
    const newPayments = [...(project.payments || [])];
    if (newPayments[paymentIndex]) {
      const currentStatus = newPayments[paymentIndex].status;
      const nextStatus: PaymentStatus = currentStatus === 'PENDING' ? 'INVOICED' : currentStatus === 'INVOICED' ? 'PAID' : 'PENDING';
      // Usar la fecha de cobro configurada (dueDate) como paidDate, NO la fecha actual
      newPayments[paymentIndex] = {
        ...newPayments[paymentIndex],
        status: nextStatus,
        paidDate: nextStatus === 'PAID' ? newPayments[paymentIndex].dueDate : undefined
      };
      onUpdateProject({ ...project, payments: newPayments });
    }
  };

  const getPaymentStatusColor = (status: PaymentStatus) => {
    switch (status) {
      case 'PAID': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'INVOICED': return 'bg-amber-100 text-amber-700 border-amber-200';
      default: return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  const getPaymentStatusIcon = (status: PaymentStatus) => {
    switch (status) {
      case 'PAID': return <Check size={10} />;
      case 'INVOICED': return <FileText size={10} />;
      default: return <Clock size={10} />;
    }
  };

  const handleDragStart = (e: React.DragEvent, projectId: string) => {
      e.dataTransfer.setData('projectId', projectId);
  };

  const handleDrop = (e: React.DragEvent, status: ProjectStatus) => {
      e.preventDefault();
      const projectId = e.dataTransfer.getData('projectId');
      const project = projects.find(p => p.id === projectId);
      if (project && project.status !== status) {
          onUpdateProject({ ...project, status });
      }
  };

  const handleGenerateUpdateEmail = async (project: Project) => {
      setLoadingEmail(true);
      const clientName = clients.find(c => c.id === project.clientId)?.name || "Cliente";
      const draft = await generateClientEmail(clientName, project.status, 'formal');
      setEmailDraft({ content: draft, projectId: project.id });
      setLoadingEmail(false);
  };

  const fmtMoney = (amount: number, currency: Currency, original: number) => {
      if (currency === 'UF') return `${original} UF`;
      return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(amount);
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-slate-800">Tablero de Proyectos</h2>
        <button 
            onClick={() => handleOpenModal()}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition"
        >
            <Plus size={18} /> Nuevo Proyecto
        </button>
      </div>

      <div className="flex-1 overflow-x-auto pb-4">
        <div className="flex gap-6 min-w-[1000px] h-full">
            {columns.map(status => (
                <div 
                    key={status} 
                    className={`flex-1 min-w-[280px] rounded-xl flex flex-col ${getStatusColor(status)} border-t-4`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => handleDrop(e, status)}
                >
                    <div className="p-3 font-semibold text-slate-700 flex justify-between items-center">
                        {status}
                        <span className="text-xs bg-white/50 px-2 py-1 rounded-full text-slate-500">
                            {projects.filter(p => p.status === status).length}
                        </span>
                    </div>
                    <div className="p-3 space-y-3 overflow-y-auto flex-1 custom-scrollbar">
                        {projects.filter(p => p.status === status).map(project => {
                            const client = clients.find(c => c.id === project.clientId);
                            const owner = team.find(t => t.id === project.ownerId);

                            return (
                                <div 
                                    key={project.id} 
                                    draggable
                                    onDragStart={(e) => handleDragStart(e, project.id)}
                                    className="bg-white p-4 rounded-lg shadow-sm border border-slate-100 hover:shadow-md transition cursor-grab active:cursor-grabbing group relative"
                                >
                                    <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition">
                                         <button onClick={() => handleOpenModal(project)} className="p-1 text-slate-300 hover:text-indigo-600">
                                            <MoreHorizontal size={16} />
                                        </button>
                                        <button onClick={() => onDeleteProject(project.id)} className="p-1 text-slate-300 hover:text-red-500">
                                            <Trash2 size={16} />
                                        </button>
                                    </div>

                                    <div className="text-xs text-indigo-600 font-medium mb-1">{client?.company}</div>
                                    <h4 className="font-semibold text-slate-800 mb-2 leading-tight pr-6">{project.name}</h4>
                                    
                                    <div className="flex flex-wrap gap-2 mb-3">
                                        <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                            {project.serviceType}
                                        </span>
                                        {project.budget > 0 && (
                                            <span className="text-xs px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center gap-0.5 font-mono">
                                                <DollarSign size={10} /> {fmtMoney(project.budget, project.currency, project.originalAmount)}
                                            </span>
                                        )}
                                    </div>

                                    {/* Payment Status */}
                                    {project.payments && project.payments.length > 0 && (
                                      <div className="flex gap-1 mb-2">
                                        {project.payments.map((payment, idx) => (
                                          <button
                                            key={idx}
                                            onClick={(e) => { e.stopPropagation(); handleTogglePaymentStatus(project, idx); }}
                                            className={`flex-1 text-[10px] px-1.5 py-1 rounded border flex items-center justify-center gap-1 transition hover:opacity-80 ${getPaymentStatusColor(payment.status)}`}
                                            title={`${payment.percentage}% - ${payment.status === 'PAID' ? 'Pagado' : payment.status === 'INVOICED' ? 'Facturado' : 'Pendiente'} - Click para cambiar`}
                                          >
                                            {getPaymentStatusIcon(payment.status)}
                                            <span>{payment.percentage}%</span>
                                          </button>
                                        ))}
                                      </div>
                                    )}

                                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-50">
                                        <div className="flex items-center gap-2" title={`Responsable: ${owner?.name}`}>
                                            {owner ? (
                                                <img src={owner.avatar} alt={owner.name} className="w-6 h-6 rounded-full border border-white shadow-sm" />
                                            ) : <div className="w-6 h-6 rounded-full bg-slate-200"></div>}
                                            <span className="text-xs text-slate-500">{owner?.name.split(' ')[0]}</span>
                                        </div>
                                        <div className="flex items-center gap-3 text-slate-400">
                                            {project.files.length > 0 && <Paperclip size={14} />}
                                            <div className="flex items-center gap-1 text-xs" title="Fecha entrega">
                                                <Calendar size={14} />
                                                {new Date(project.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Quick Actions */}
                                    <div className="mt-2 pt-2 border-t border-slate-50 flex justify-end">
                                       <button 
                                          onClick={() => handleGenerateUpdateEmail(project)}
                                          className="text-xs text-indigo-500 hover:text-indigo-700 flex items-center gap-1"
                                          title="Generar Email de Status con IA"
                                        >
                                          <MessageSquare size={12} /> Email Update
                                       </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            ))}
        </div>
      </div>

        {/* Edit/Create Modal */}
        {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 animate-fade-in">
            <h3 className="text-xl font-bold mb-4 text-slate-800">{editingProject ? 'Editar Proyecto' : 'Nuevo Proyecto'}</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                     <label className="block text-xs font-medium text-slate-700 mb-1">Nombre del Proyecto</label>
                     <input required type="text" className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                     <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Cliente</label>
                        <select required className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500" value={formData.clientId} onChange={e => setFormData({...formData, clientId: e.target.value})}>
                            <option value="">Seleccionar...</option>
                            {clients.map(c => <option key={c.id} value={c.id}>{c.company}</option>)}
                        </select>
                     </div>
                     <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Servicio</label>
                        <select required className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500" value={formData.serviceType} onChange={e => setFormData({...formData, serviceType: e.target.value as ServiceType})}>
                            {Object.values(ServiceType).map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                     </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                     <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Fecha Inicio</label>
                        <input required type="date" className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500" value={formData.startDate} onChange={e => { setFormData({...formData, startDate: e.target.value}); setFirstPaymentDate(e.target.value); }} />
                     </div>
                     <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Fecha Entrega</label>
                        <input required type="date" className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500" value={formData.dueDate} onChange={e => { setFormData({...formData, dueDate: e.target.value}); setSecondPaymentDate(e.target.value); }} />
                     </div>
                </div>

                {/* Monto y División de Pagos */}
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                  <div className="flex justify-between items-center mb-3">
                    <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                      <CreditCard size={16} /> Facturación del Proyecto
                    </label>
                    <div className="flex bg-white rounded border border-slate-200 overflow-hidden">
                        <button type="button" onClick={() => setFormData({...formData, currency: 'CLP'})} className={`px-2 py-0.5 text-[10px] ${formData.currency === 'CLP' ? 'bg-indigo-600 text-white' : 'text-slate-500'}`}>CLP</button>
                        <button type="button" onClick={() => setFormData({...formData, currency: 'UF'})} className={`px-2 py-0.5 text-[10px] ${formData.currency === 'UF' ? 'bg-indigo-600 text-white' : 'text-slate-500'}`}>UF</button>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="block text-xs font-medium text-slate-600 mb-1">Monto Total</label>
                    <div className="relative">
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 text-xs">{formData.currency === 'UF' ? 'UF' : '$'}</span>
                        <input type="number" step="0.01" className="w-full border p-2 pl-6 rounded focus:ring-2 focus:ring-indigo-500 bg-white" value={formData.originalAmount} onChange={e => setFormData({...formData, originalAmount: Number(e.target.value)})} />
                    </div>
                    {formData.currency === 'UF' && formData.originalAmount ? (
                         <p className="text-[10px] text-indigo-500 mt-1">≈ {new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(Number(formData.originalAmount || 0) * ufValue)} CLP</p>
                    ) : null}
                  </div>

                  <div className="mb-3">
                    <label className="block text-xs font-medium text-slate-600 mb-2">División de Cobros</label>
                    <div className="flex gap-2 mb-2">
                      {[{first: 50, second: 50}, {first: 30, second: 70}, {first: 100, second: 0}].map(split => (
                        <button
                          key={`${split.first}-${split.second}`}
                          type="button"
                          onClick={() => setPaymentSplit(split)}
                          className={`px-3 py-1 text-xs rounded border ${paymentSplit.first === split.first ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'}`}
                        >
                          {split.second === 0 ? '100%' : `${split.first}/${split.second}`}
                        </button>
                      ))}
                    </div>
                  </div>

                  {paymentSplit.second > 0 ? (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-white p-3 rounded border border-slate-200">
                        <div className="text-xs font-medium text-slate-500 mb-1">1er Cobro ({paymentSplit.first}%)</div>
                        <div className="text-sm font-bold text-slate-800">
                          {formData.currency === 'UF' ? `${((formData.originalAmount || 0) * paymentSplit.first / 100).toFixed(1)} UF` : `$${((formData.originalAmount || 0) * paymentSplit.first / 100).toLocaleString()}`}
                        </div>
                        <input type="date" className="mt-2 w-full border p-1 text-xs rounded" value={firstPaymentDate} onChange={e => setFirstPaymentDate(e.target.value)} />
                      </div>
                      <div className="bg-white p-3 rounded border border-slate-200">
                        <div className="text-xs font-medium text-slate-500 mb-1">2do Cobro ({paymentSplit.second}%)</div>
                        <div className="text-sm font-bold text-slate-800">
                          {formData.currency === 'UF' ? `${((formData.originalAmount || 0) * paymentSplit.second / 100).toFixed(1)} UF` : `$${((formData.originalAmount || 0) * paymentSplit.second / 100).toLocaleString()}`}
                        </div>
                        <input type="date" className="mt-2 w-full border p-1 text-xs rounded" value={secondPaymentDate} onChange={e => setSecondPaymentDate(e.target.value)} />
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white p-3 rounded border border-slate-200">
                      <div className="text-xs font-medium text-slate-500 mb-1">Cobro Único (100%)</div>
                      <div className="text-sm font-bold text-slate-800">
                        {formData.currency === 'UF' ? `${formData.originalAmount || 0} UF` : `$${(formData.originalAmount || 0).toLocaleString()}`}
                      </div>
                      <input type="date" className="mt-2 w-full border p-1 text-xs rounded" value={firstPaymentDate} onChange={e => setFirstPaymentDate(e.target.value)} />
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-4">
                     <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Responsable (Owner)</label>
                        <select required className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500" value={formData.ownerId} onChange={e => setFormData({...formData, ownerId: e.target.value})}>
                             <option value="">Seleccionar...</option>
                            {team.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                     </div>
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Descripción</label>
                    <textarea className="w-full border p-2 rounded focus:ring-2 focus:ring-indigo-500 h-20" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
                </div>
                
                 <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Archivos (Simulado)</label>
                    <input type="file" className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100" />
                    {editingProject?.files.length ? (
                        <div className="mt-2 text-xs text-slate-500">
                             Adjuntos: {editingProject.files.map(f => f.name).join(', ')}
                        </div>
                    ) : null}
                </div>

                <div className="flex justify-end gap-2 mt-6">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded">Cancelar</button>
                    <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700">Guardar</button>
                </div>
            </form>
          </div>
        </div>
      )}

      {/* Email Draft Modal */}
      {(emailDraft || loadingEmail) && (
           <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
               <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 animate-fade-in relative">
                   <button onClick={() => setEmailDraft(null)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600"><XCircle size={20}/></button>
                   <h3 className="text-lg font-bold mb-2 text-slate-800 flex items-center gap-2">
                       <Bot size={20} className="text-purple-600" /> Borrador de Email (IA)
                   </h3>
                   {loadingEmail ? (
                       <div className="py-8 text-center text-slate-500">Generando borrador...</div>
                   ) : (
                       <>
                        <p className="text-xs text-slate-500 mb-3">Este es un borrador generado para actualizar al cliente.</p>
                        <textarea 
                            className="w-full h-40 p-3 border rounded-lg bg-slate-50 text-sm focus:ring-2 focus:ring-indigo-500"
                            value={emailDraft?.content}
                            onChange={(e) => setEmailDraft(prev => prev ? {...prev, content: e.target.value} : null)}
                        ></textarea>
                        <div className="flex justify-end mt-4">
                            <button onClick={() => { alert('Correo copiado al portapapeles'); setEmailDraft(null); }} className="px-4 py-2 bg-indigo-600 text-white rounded text-sm hover:bg-indigo-700">Copiar y Cerrar</button>
                        </div>
                       </>
                   )}
               </div>
           </div>
      )}
    </div>
  );
};
