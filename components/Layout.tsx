
import React from 'react';
import { LayoutDashboard, Users, Briefcase, Settings, Menu, X, LogOut, Megaphone, BadgeDollarSign, Calculator, PieChart, Contact, Receipt, UserCog, FileText } from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
  ufValue: number;
  onUfChange: (val: number) => void;
}

export const Layout: React.FC<LayoutProps> = ({ children, activeTab, onTabChange, ufValue, onUfChange }) => {
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);

  const NavItem = ({ id, icon, label }: { id: string, icon: React.ReactNode, label: string }) => (
    <button
      onClick={() => { onTabChange(id); setIsSidebarOpen(false); }}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors mb-1 ${
        activeTab === id 
          ? 'bg-indigo-600 text-white shadow-md' 
          : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
      }`}
    >
      {icon}
      <span className="font-medium">{label}</span>
    </button>
  );

  return (
    <div className="flex h-screen bg-slate-100 overflow-hidden">
      {/* Mobile Overlay */}
      {isSidebarOpen && (
        <div 
            className="fixed inset-0 bg-black/50 z-20 md:hidden"
            onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed md:relative z-30 w-64 h-full bg-slate-900 text-white flex flex-col transition-transform duration-300
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <div className="p-6 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center font-bold text-xl">A</div>
            <span className="font-bold text-lg tracking-tight">AgenciaCentral</span>
          </div>
          <button onClick={() => setIsSidebarOpen(false)} className="md:hidden text-slate-400">
            <X size={24} />
          </button>
        </div>

        <nav className="flex-1 p-4 overflow-y-auto">
          <NavItem id="dashboard" icon={<LayoutDashboard size={20} />} label="Resumen Financiero" />
          <NavItem id="clients" icon={<PieChart size={20} />} label="Gestión & Finanzas" />
          <NavItem id="leads" icon={<Megaphone size={20} />} label="Leads & Ventas" />
          <NavItem id="contacts" icon={<Contact size={20} />} label="Directorio Contactos" />
          <NavItem id="projects" icon={<Briefcase size={20} />} label="Proyectos" />

          <div className="my-3 border-t border-slate-700" />
          <p className="px-4 py-2 text-xs text-slate-500 uppercase font-semibold">Administración</p>
          <NavItem id="employees" icon={<UserCog size={20} />} label="Empleados" />
          <NavItem id="payroll" icon={<FileText size={20} />} label="Nómina Mensual" />
          <NavItem id="expenses" icon={<Receipt size={20} />} label="Gastos" />
        </nav>
        
        {/* UF Control */}
        <div className="p-4 bg-slate-800/50 mx-4 rounded-xl mb-2 border border-slate-700">
            <label className="flex items-center gap-2 text-xs text-slate-400 uppercase font-semibold mb-2">
                <Calculator size={12} /> Valor UF Hoy
            </label>
            <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">$</span>
                <input 
                    type="number" 
                    value={ufValue}
                    onChange={(e) => onUfChange(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-1.5 pl-6 text-sm text-white focus:ring-1 focus:ring-indigo-500 outline-none"
                />
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Calcula montos en CLP.</p>
        </div>

        <div className="p-4 border-t border-slate-800">
           <button className="flex items-center gap-3 px-4 py-2 text-slate-400 hover:text-white transition w-full">
                <Settings size={20} />
                <span className="text-sm">Configuración</span>
           </button>
           <div className="flex items-center gap-3 mt-4 px-4 pt-4 border-t border-slate-800">
                <img src="https://picsum.photos/seed/admin/40" alt="Admin" className="w-8 h-8 rounded-full" />
                <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">Admin User</p>
                    <p className="text-xs text-slate-500 truncate">Dueño</p>
                </div>
                <LogOut size={16} className="text-slate-500 cursor-pointer hover:text-white" />
           </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 h-16 flex items-center justify-between px-6 shadow-sm">
          <button 
            className="md:hidden text-slate-500 hover:text-slate-700"
            onClick={() => setIsSidebarOpen(true)}
          >
            <Menu size={24} />
          </button>
          <div className="flex-1 md:flex-none">
              <h1 className="text-lg font-semibold text-slate-800 md:hidden ml-4 capitalize">{activeTab === 'clients' ? 'Gestión & Finanzas' : activeTab}</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden md:flex flex-col items-end mr-2">
                <span className="text-xs text-slate-400 font-medium">Valor UF Referencia</span>
                <span className="text-sm font-bold text-slate-700">${ufValue.toLocaleString('es-CL')}</span>
            </div>
            <span className="text-xs text-slate-400 hidden sm:inline">v1.5.0</span>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 md:p-8">
            <div className="max-w-7xl mx-auto h-full">
                 {children}
            </div>
        </div>
      </main>
    </div>
  );
};
