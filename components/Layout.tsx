import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  FileText, 
  Users, 
  Settings, 
  Menu, 
  X,
  LogOut,
  Building2,
  UserCircle
} from 'lucide-react';
import { User, UserRole } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
  currentUser: User;
  onLogout: () => void;
}

const Layout: React.FC<LayoutProps> = ({ children, activeTab, onTabChange, currentUser, onLogout }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

  const getNavItems = () => {
    const common = [
       { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
       { id: 'profile', label: 'Profile', icon: <UserCircle size={20} /> },
    ];

    if (currentUser.role === UserRole.ADMIN) {
      return [
        { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
        { id: 'units', label: 'Kelola Unit', icon: <Building2 size={20} /> },
        { id: 'users', label: 'Kelola Pengguna', icon: <Users size={20} /> },
        { id: 'minutes', label: 'Daftar Notulen', icon: <FileText size={20} /> }, // Read only
        { id: 'profile', label: 'Profile', icon: <UserCircle size={20} /> },
      ];
    }

    if (currentUser.role === UserRole.NOTULIS) {
      return [
        { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
        { id: 'minutes', label: 'Daftar Notulen', icon: <FileText size={20} /> },
        { id: 'peserta', label: 'Menu Peserta', icon: <Users size={20} /> },
        { id: 'profile', label: 'Profile', icon: <UserCircle size={20} /> },
      ];
    }

    if (currentUser.role === UserRole.PESERTA) {
      return [
        { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
        { id: 'profile', label: 'Profile', icon: <UserCircle size={20} /> },
      ];
    }

    return common;
  };

  const navItems = getNavItems();

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-20 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside 
        className={`
          fixed lg:static inset-y-0 left-0 z-30
          w-64 bg-slate-900 text-white transform transition-transform duration-300 cubic-bezier(0.4, 0, 0.2, 1)
          ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          shadow-xl lg:shadow-none
        `}
      >
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center shadow-lg shadow-blue-500/30">
              <FileText className="text-white" size={18} />
            </div>
            <span className="text-xl font-bold tracking-tight">NotulenKu</span>
          </div>
          <button onClick={toggleSidebar} className="lg:hidden text-slate-400 hover:text-white transition-colors">
            <X size={24} />
          </button>
        </div>

        <nav className="p-4 space-y-2 overflow-y-auto max-h-[calc(100vh-140px)]">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                onTabChange(item.id);
                setIsSidebarOpen(false);
              }}
              className={`
                w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-all duration-200
                ${activeTab === item.id 
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20 translate-x-1' 
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white hover:translate-x-1'}
              `}
            >
              {item.icon}
              <span className="font-medium">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="absolute bottom-0 w-full p-4 border-t border-slate-800 bg-slate-900">
          <button 
            onClick={onLogout}
            className="flex items-center space-x-3 px-4 py-3 w-full text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-all"
          >
            <LogOut size={20} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col h-full overflow-hidden w-full relative">
        {/* Header */}
        <header className="bg-white border-b border-slate-200 h-16 flex items-center justify-between px-4 md:px-6 shadow-sm z-10 shrink-0">
          <button onClick={toggleSidebar} className="lg:hidden text-slate-600 hover:text-slate-900 p-2 -ml-2 rounded-lg hover:bg-slate-100 transition-colors">
            <Menu size={24} />
          </button>
          
          <div className="flex items-center space-x-3 md:space-x-4 ml-auto">
            <div className="flex flex-col items-end mr-1">
              <span className="text-sm font-semibold text-slate-900 leading-tight">{currentUser.name.split(' ')[0]}</span>
              <span className="text-[10px] md:text-xs text-slate-500 capitalize">{currentUser.role}</span>
            </div>
            
            <div className="w-9 h-9 md:w-10 md:h-10 bg-slate-100 rounded-full flex items-center justify-center border-2 border-white shadow-md overflow-hidden text-slate-600 font-bold shrink-0">
              {currentUser.photo_user || currentUser.photoBase64 ? (
                <img src={currentUser.photo_user || currentUser.photoBase64} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <span>{currentUser.name.charAt(0)}</span>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 scroll-smooth">
          <div className="max-w-7xl mx-auto w-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;