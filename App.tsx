import React, { useState, useEffect } from 'react';
import Layout from './components/Layout';
import MinuteList from './components/MinuteList';
import MinuteForm from './components/MinuteForm';
import UserManager from './components/UserManager';
import UnitManager from './components/UnitManager';
import Profile from './components/Profile';
import Modal from './components/Modal';
import { BarChart, DonutChart } from './components/DashboardCharts';
import { getMinutes, createMinute, updateMinute, updateParticipantStatus, authenticateUser, getUser, getUnits, getUsers } from './services/firestoreService';
import { Minute, User, UserRole, AttendanceStatus, Unit } from './types';
import { Loader2, LogIn, UserCheck, AlertCircle, Eye, Download, CheckCircle, MapPin, Calendar, X, Filter } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useToast } from './components/Toast';

// Login Component
const LoginScreen: React.FC<{ onLogin: (user: User) => void }> = ({ onLogin }) => {
  const [identifier, setIdentifier] = useState(''); // Email or NIK
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const user = await authenticateUser(identifier, password);
      if (user) {
        onLogin(user);
      } else {
        setError('Login gagal. Periksa NIK/Email atau Password anda.');
      }
    } catch (err) {
      setError('Terjadi kesalahan saat login.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-blue-600 rounded-xl flex items-center justify-center mx-auto mb-4">
            <UserCheck className="text-white" size={32} />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">NotulenKu</h1>
          <p className="text-slate-500 mt-2">Masuk untuk mengakses sistem</p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-sm rounded-lg flex items-center gap-2">
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">NIK atau Email</label>
            <input 
              type="text" 
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder="Masukkan NIK atau Email"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input 
              type="password" 
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder="Masukkan Password"
            />
            <p className="text-xs text-slate-400 mt-1">*Default password untuk peserta baru adalah NIK</p>
          </div>

          <button 
            type="submit" 
            disabled={isLoading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-blue-900/20 transition-all flex items-center justify-center gap-2 mt-4"
          >
            {isLoading ? <Loader2 className="animate-spin" size={20} /> : <LogIn size={20} />}
            <span>Sign In</span>
          </button>
        </form>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [viewState, setViewState] = useState<'list' | 'create' | 'edit'>('list');
  const [minutes, setMinutes] = useState<Minute[]>([]);
  // Extra state for Admin Dashboard
  const [allUnits, setAllUnits] = useState<Unit[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  
  // Dashboard Filters State
  const [statsYear, setStatsYear] = useState<number>(new Date().getFullYear());
  const [statsMonth, setStatsMonth] = useState<number | 'all'>('all');

  const [selectedMinute, setSelectedMinute] = useState<Minute | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(false);
  
  // Modal State for Attendance
  const [attendanceModal, setAttendanceModal] = useState<{isOpen: boolean, minute: Minute | null}>({
    isOpen: false, 
    minute: null
  });
  const [isAttendanceSubmitting, setIsAttendanceSubmitting] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (currentUser) {
      fetchData();
    }
  }, [currentUser, activeTab]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const minutesData = await getMinutes(currentUser?.id, currentUser?.role, currentUser?.unitId);
      setMinutes(minutesData);

      // If Admin, fetch extra data for dashboard stats
      if (currentUser?.role === UserRole.ADMIN && activeTab === 'dashboard') {
        const [u, us] = await Promise.all([getUnits(), getUsers()]);
        setAllUnits(u);
        setAllUsers(us);
      }
      // If Notulis, we might want unit names for context, though they only see their unit usually
      if (currentUser?.role === UserRole.NOTULIS && activeTab === 'dashboard') {
         // Could fetch units if needed for better labels, but optional
      }

    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const refreshUserProfile = async () => {
    if (!currentUser?.id) return;
    const freshUser = await getUser(currentUser.id);
    if (freshUser) {
      setCurrentUser(freshUser);
    }
  };

  const handleCreateSubmit = async (data: Partial<Minute>) => {
    setIsLoading(true);
    try {
      await createMinute({ ...data, authorId: currentUser?.id });
      await fetchData();
      setViewState('list');
    } catch (err) {
      console.error(err);
      alert('Failed to save minute');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditSubmit = async (data: Partial<Minute>) => {
    if (!selectedMinute?.id) return;
    setIsLoading(true);
    try {
      await updateMinute(selectedMinute.id, data);
      await fetchData();
      setViewState('list');
      setSelectedMinute(undefined);
    } catch (err) {
      console.error(err);
      alert('Failed to update minute');
    } finally {
      setIsLoading(false);
    }
  };

  // 1. Open Modal Logic
  const openAttendanceConfirmation = (minute: Minute) => {
    if (currentUser?.role !== UserRole.PESERTA) return;
    
    // Validasi apakah user benar peserta di notulen ini
    const me = minute.participants.find(p => p.userId === currentUser?.id);
    if (!me) {
      showToast("Maaf, Anda tidak terdaftar dalam daftar peserta rapat ini.", 'error');
      return;
    }

    setAttendanceModal({ isOpen: true, minute });
  };

  // 2. Confirm Logic (Executed inside Modal)
  const confirmAttendance = async () => {
    if (!attendanceModal.minute || !currentUser?.id) return;

    setIsAttendanceSubmitting(true);
    try {
      await updateParticipantStatus(attendanceModal.minute.id!, currentUser.id, AttendanceStatus.HADIR);
      await fetchData(); // Refresh data
      // Close modal but keep minute data for exit animation
      setAttendanceModal(prev => ({ ...prev, isOpen: false })); 
      showToast("Kehadiran berhasil dikonfirmasi!");
    } catch (error) {
      console.error("Attendance update failed:", error);
      showToast("Gagal menyimpan kehadiran. Silakan coba lagi.", 'error');
    } finally {
      setIsAttendanceSubmitting(false);
    }
  };

  const handleDownloadPDF = (minute: Minute, e?: React.MouseEvent) => {
    if (e) e.stopPropagation(); 
    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text("NOTULEN RAPAT", 105, 15, { align: "center" });
    
    doc.setFontSize(12);
    doc.text(`Judul: ${minute.title}`, 14, 30);
    doc.text(`Tanggal: ${minute.date}`, 14, 38);
    doc.text(`Lokasi: ${minute.location}`, 14, 46);
    doc.text(`Status: ${minute.status.toUpperCase()}`, 14, 54);

    doc.text("Isi Notulen:", 14, 65);
    const splitContent = doc.splitTextToSize(minute.content, 180);
    doc.text(splitContent, 14, 72);

    let finalY = 72 + (splitContent.length * 7);

    doc.text("Kesimpulan:", 14, finalY + 10);
    const splitConcl = doc.splitTextToSize(minute.conclusion, 180);
    doc.text(splitConcl, 14, finalY + 17);
    
    finalY = finalY + 17 + (splitConcl.length * 7);

    // Participants Table
    doc.text("Daftar Hadir:", 14, finalY + 10);
    
    const participantsData = minute.participants.map(p => [p.name, p.attendance]);
    
    autoTable(doc, {
      startY: finalY + 15,
      head: [['Nama Peserta', 'Status Kehadiran']],
      body: participantsData,
    });

    const tableFinalY = (doc as any).lastAutoTable.finalY;
    if (minute.attachments && minute.attachments.length > 0) {
      doc.text("Lampiran:", 14, tableFinalY + 10);
      minute.attachments.forEach((att, index) => {
        const text = `- ${att.fileName} (${att.filePath})`;
        doc.text(text, 20, tableFinalY + 17 + (index * 7));
      });
    }

    doc.save(`Notulen-${minute.title.replace(/\s+/g, '-')}.pdf`);
  };

  // --- Statistics Calculation Helpers ---

  // Admin Stats
  const getAdminCharts = () => {
    // 1. Meetings per Unit (Bar Chart) - Filtered by Date
    const unitCounts: Record<string, number> = {};
    allUnits.forEach(u => unitCounts[u.id!] = 0);
    
    const filteredMinutes = minutes.filter(m => {
      const d = new Date(m.date);
      const yearMatch = d.getFullYear() === statsYear;
      const monthMatch = statsMonth === 'all' || d.getMonth() === statsMonth;
      return yearMatch && monthMatch;
    });

    filteredMinutes.forEach(m => {
      if (unitCounts[m.unitId] !== undefined) {
        unitCounts[m.unitId]++;
      }
    });

    // Don't filter out units with 0 meetings for Admin view, so they can see inactivity
    const barData = allUnits.map(u => ({
      label: u.name,
      value: unitCounts[u.id!] || 0
    }));

    // 2. User Roles (Donut Chart)
    const roleCounts = { [UserRole.ADMIN]: 0, [UserRole.NOTULIS]: 0, [UserRole.PESERTA]: 0 };
    allUsers.forEach(u => {
      if (roleCounts[u.role] !== undefined) roleCounts[u.role]++;
    });

    const donutData = [
      { label: 'Admin', value: roleCounts[UserRole.ADMIN], color: '#A855F7' }, // Purple
      { label: 'Notulis', value: roleCounts[UserRole.NOTULIS], color: '#3B82F6' }, // Blue
      { label: 'Peserta', value: roleCounts[UserRole.PESERTA], color: '#22C55E' }, // Green
    ];

    return { barData, donutData };
  };

  // Notulis Stats
  const getNotulisCharts = () => {
    // 1. Monthly Activity (Bar Chart)
    const monthCounts: Record<string, number> = {};
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    
    minutes.forEach(m => {
      const d = new Date(m.date);
      const monthIdx = d.getMonth();
      const key = months[monthIdx];
      monthCounts[key] = (monthCounts[key] || 0) + 1;
    });
    
    const barData = Object.keys(monthCounts).map(k => ({ label: k, value: monthCounts[k] }));

    // 2. Attendance Overview (Donut Chart) for THEIR minutes
    let totalPresent = 0;
    let totalAbsent = 0;

    minutes.forEach(m => {
      m.participants.forEach(p => {
        if (p.attendance === AttendanceStatus.HADIR) totalPresent++;
        else totalAbsent++;
      });
    });

    const donutData = [
      { label: 'Hadir', value: totalPresent, color: '#22C55E' },
      { label: 'Tidak Hadir', value: totalAbsent, color: '#EF4444' },
    ];

    return { barData, donutData };
  };


  if (!currentUser) {
    return <LoginScreen onLogin={(user) => {
      setCurrentUser(user);
      setActiveTab('dashboard');
    }} />;
  }

  const renderDashboard = () => {
    const adminStats = currentUser.role === UserRole.ADMIN ? getAdminCharts() : null;
    const notulisStats = currentUser.role === UserRole.NOTULIS ? getNotulisCharts() : null;
    const months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    const currentYear = new Date().getFullYear();
    const years = Array.from({length: 5}, (_, i) => currentYear - i);

    return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-slate-900">Dashboard {currentUser.role}</h1>
      
      {/* Counters Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="text-sm font-medium text-slate-500 uppercase">Total Rapat</h3>
          <p className="text-3xl font-bold text-slate-900 mt-2">{minutes.length}</p>
        </div>
        
        {currentUser.role !== UserRole.PESERTA && (
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="text-sm font-medium text-slate-500 uppercase">Draft Pending</h3>
            <p className="text-3xl font-bold text-amber-500 mt-2">
              {minutes.filter(m => m.status === 'draft').length}
            </p>
          </div>
        )}

        {currentUser.role === UserRole.ADMIN && (
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="text-sm font-medium text-slate-500 uppercase">Total Pengguna</h3>
            <p className="text-3xl font-bold text-blue-500 mt-2">
              {allUsers.length}
            </p>
          </div>
        )}

        {currentUser.role === UserRole.PESERTA && (
           <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
           <h3 className="text-sm font-medium text-slate-500 uppercase">Kehadiran Saya</h3>
           <p className="text-3xl font-bold text-green-500 mt-2">
             {minutes.filter(m => m.participants.some(p => p.userId === currentUser.id && p.attendance === AttendanceStatus.HADIR)).length}
           </p>
         </div>
        )}
      </div>

      {/* Charts Section for Admin & Notulis */}
      {(currentUser.role === UserRole.ADMIN && adminStats) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          <div className="h-full min-h-[350px]">
            <BarChart 
               data={adminStats.barData} 
               title="Statistik Rapat per Unit"
               color="bg-blue-500"
               headerAction={
                 <div className="flex flex-col sm:flex-row gap-2">
                    <select 
                      value={statsMonth} 
                      onChange={(e) => setStatsMonth(e.target.value === 'all' ? 'all' : parseInt(e.target.value))}
                      className="px-2 py-1 border border-slate-300 rounded text-sm bg-white text-slate-700 outline-none focus:ring-1 focus:ring-blue-500"
                    >
                       <option value="all">Semua Bulan</option>
                       {months.map((m, i) => <option key={i} value={i}>{m}</option>)}
                    </select>
                    <select 
                      value={statsYear}
                      onChange={(e) => setStatsYear(parseInt(e.target.value))}
                      className="px-2 py-1 border border-slate-300 rounded text-sm bg-white text-slate-700 outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      {years.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                 </div>
               }
             />
          </div>
          <div className="min-h-[320px]">
            <DonutChart 
              data={adminStats.donutData} 
              title="Komposisi Pengguna" 
            />
          </div>
        </div>
      )}

      {(currentUser.role === UserRole.NOTULIS && notulisStats) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          <div className="h-full min-h-[350px]">
             <BarChart 
               data={notulisStats.barData} 
               title="Aktivitas Rapat Bulanan" 
               color="bg-indigo-500"
             />
          </div>
          <div className="min-h-[320px]">
             <DonutChart 
               data={notulisStats.donutData} 
               title="Persentase Kehadiran Peserta" 
             />
          </div>
        </div>
      )}

      {/* Recent List for Peserta */}
      {currentUser.role === UserRole.PESERTA && (
        <div className="mt-8">
          <h3 className="text-lg font-bold mb-4">Rapat Terbaru Anda</h3>
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <ul className="divide-y divide-slate-200">
              {minutes.slice(0, 5).map(m => {
                const me = m.participants.find(p => p.userId === currentUser.id);
                const isAttended = me?.attendance === AttendanceStatus.HADIR;
                return (
                  <li key={m.id} className="p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:bg-slate-50 transition-colors">
                    <div className="flex-1">
                      <div className="font-medium text-slate-900 text-lg">{m.title}</div>
                      <div className="text-sm text-slate-500 flex gap-2 mt-1">
                        <span>{m.date}</span>
                        <span> - {m.location}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 w-full md:w-auto mt-2 md:mt-0">
                      <button 
                        onClick={() => { setSelectedMinute(m); setViewState('edit'); setActiveTab('minutes'); }}
                        className="flex-1 md:flex-none px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 flex items-center justify-center gap-2 transition-colors"
                      >
                        <Eye size={16} /> Lihat
                      </button>
                      
                      <button 
                         onClick={(e) => handleDownloadPDF(m, e)}
                         className="flex-1 md:flex-none px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 flex items-center justify-center gap-2 transition-colors"
                      >
                         <Download size={16} /> Download
                      </button>

                      {isAttended ? (
                        <div className="flex-1 md:flex-none px-4 py-2 bg-green-100 text-green-700 rounded-lg text-sm font-bold border border-green-200 flex items-center justify-center gap-2 cursor-default">
                          <CheckCircle size={16} /> Hadir
                        </div>
                      ) : (
                        <button 
                          onClick={() => openAttendanceConfirmation(m)}
                          className="flex-1 md:flex-none px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 shadow-sm transition-colors flex items-center justify-center gap-2"
                        >
                          Klik Hadir
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
              {minutes.length === 0 && <li className="p-8 text-center text-slate-500 italic">Tidak ada jadwal rapat yang diikuti.</li>}
            </ul>
          </div>
        </div>
      )}
    </div>
  )};

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return renderDashboard();
      case 'units':
        return currentUser.role === UserRole.ADMIN ? <UnitManager /> : null;
      case 'users':
        return currentUser.role === UserRole.ADMIN ? <UserManager roleFilter={undefined} /> : null;
      case 'peserta':
        return currentUser.role === UserRole.NOTULIS ? <UserManager roleFilter={UserRole.PESERTA} title="Kelola Data Peserta" /> : null;
      case 'profile':
        return <Profile user={currentUser} onUpdate={refreshUserProfile} />;
      case 'minutes':
        if (viewState === 'create') {
          return (
            <MinuteForm 
              isLoading={isLoading} 
              onSubmit={handleCreateSubmit} 
              onCancel={() => setViewState('list')} 
              userUnitId={currentUser.unitId}
            />
          );
        }
        if (viewState === 'edit' && selectedMinute) {
          if (currentUser.role === UserRole.ADMIN || currentUser.role === UserRole.PESERTA) {
             return (
               <MinuteForm 
                  initialData={selectedMinute} 
                  readOnly={true} 
                  isLoading={false} 
                  onSubmit={async () => {}} 
                  onCancel={() => {
                    setSelectedMinute(undefined); 
                    setViewState('list');
                    if (currentUser.role === UserRole.PESERTA) setActiveTab('dashboard');
                  }} 
               />
             ); 
          }
          return (
             <MinuteForm 
               initialData={selectedMinute} 
               isLoading={isLoading} 
               onSubmit={handleEditSubmit} 
               onCancel={() => {setSelectedMinute(undefined); setViewState('list');}} 
               userUnitId={currentUser.unitId}
             />
          );
        }
        return (
          <>
            {isLoading ? (
               <div className="flex justify-center items-center h-64">
                <Loader2 className="animate-spin text-blue-600" size={32} />
              </div>
            ) : (
              <MinuteList 
                minutes={minutes} 
                userRole={currentUser.role}
                onView={(m) => { setSelectedMinute(m); setViewState('edit'); }}
                onCreate={() => { setSelectedMinute(undefined); setViewState('create'); }}
              />
            )}
          </>
        );
      default:
        return null;
    }
  };

  return (
    <Layout 
      activeTab={activeTab} 
      onTabChange={(tab) => {
        setActiveTab(tab);
        setViewState('list');
      }}
      currentUser={currentUser}
      onLogout={() => setCurrentUser(null)}
    >
      {renderContent()}

      {/* Attendance Confirmation Modal */}
      <Modal isOpen={attendanceModal.isOpen} onClose={() => setAttendanceModal(prev => ({...prev, isOpen: false}))}>
          <div className="bg-blue-600 p-4 flex justify-between items-center">
              <h3 className="text-white font-bold text-lg">Konfirmasi Kehadiran</h3>
              <button 
                onClick={() => setAttendanceModal(prev => ({...prev, isOpen: false}))}
                className="text-blue-100 hover:text-white"
              >
                <X size={24} />
              </button>
            </div>
            
            <div className="p-6">
              {attendanceModal.minute && (
                <>
                  <p className="text-slate-600 mb-4">
                    Apakah Anda yakin ingin menandai diri Anda sebagai <strong>Hadir</strong> pada rapat berikut?
                  </p>
                  
                  <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-2 mb-6">
                    <div className="font-semibold text-slate-900">{attendanceModal.minute.title}</div>
                    <div className="flex items-center text-sm text-slate-500">
                      <Calendar size={14} className="mr-2" /> {attendanceModal.minute.date}
                    </div>
                    <div className="flex items-center text-sm text-slate-500">
                      <MapPin size={14} className="mr-2" /> {attendanceModal.minute.location}
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={() => setAttendanceModal(prev => ({...prev, isOpen: false}))}
                      className="flex-1 py-2.5 px-4 bg-slate-100 text-slate-700 font-medium rounded-lg hover:bg-slate-200 transition-colors"
                      disabled={isAttendanceSubmitting}
                    >
                      Batal
                    </button>
                    <button
                      onClick={confirmAttendance}
                      disabled={isAttendanceSubmitting}
                      className="flex-1 py-2.5 px-4 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 shadow-md transition-colors flex justify-center items-center"
                    >
                      {isAttendanceSubmitting ? <Loader2 className="animate-spin" size={20} /> : "Ya, Saya Hadir"}
                    </button>
                  </div>
                </>
              )}
            </div>
      </Modal>

    </Layout>
  );
};

export default App;