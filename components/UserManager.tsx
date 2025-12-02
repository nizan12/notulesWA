import React, { useState, useEffect } from 'react';
import { User, UserRole, Unit } from '../types';
import { getUsers, createUser, updateUser, deleteUser, getUnits } from '../services/firestoreService';
import { Trash2, Plus, User as UserIcon, Edit, X, AlertTriangle, Loader2 } from 'lucide-react';
import Modal from './Modal';
import { useToast } from './Toast';

interface UserManagerProps {
  roleFilter?: UserRole; // If provided, only manages users of this role
  title?: string;
}

const UserManager: React.FC<UserManagerProps> = ({ roleFilter, title = "Kelola Pengguna" }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  
  // Modal States
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [deleteModal, setDeleteModal] = useState<{isOpen: boolean, id: string | null, name: string}>({
    isOpen: false, id: null, name: ''
  });
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { showToast } = useToast();
  
  // Form State
  const [nik, setNik] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>(roleFilter || UserRole.PESERTA);
  const [unitId, setUnitId] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    loadData();
  }, [roleFilter]);

  const loadData = async () => {
    const [usersData, unitsData] = await Promise.all([
      getUsers(roleFilter), 
      getUnits()
    ]);
    setUsers(usersData);
    setUnits(unitsData);
    // Set default unit for dropdown if creating new and units exist
    if (unitsData.length > 0 && !unitId) setUnitId(unitsData[0].id!);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    const userData = {
      nik, name, email, role, unitId, phone
    };

    try {
      if (editingId) {
        await updateUser(editingId, userData);
        showToast('Data pengguna berhasil diperbarui');
      } else {
        await createUser(userData);
        showToast('Pengguna berhasil ditambahkan');
      }
      
      closeFormModal();
      loadData();
    } catch (error) {
      console.error("Failed to save user", error);
      showToast('Gagal menyimpan data pengguna', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (user: User) => {
    setEditingId(user.id!);
    setNik(user.nik);
    setName(user.name);
    setEmail(user.email);
    setRole(user.role);
    setUnitId(user.unitId || (units.length > 0 ? units[0].id! : ''));
    setPhone(user.phone || '');
    setIsFormModalOpen(true);
  };

  const handleDeleteClick = (user: User) => {
    setDeleteModal({ isOpen: true, id: user.id!, name: user.name });
  };

  const confirmDelete = async () => {
    if (deleteModal.id) {
      setIsLoading(true);
      try {
        await deleteUser(deleteModal.id);
        loadData();
        setDeleteModal({ isOpen: false, id: null, name: '' });
        showToast('Pengguna berhasil dihapus');
      } catch (error) {
        console.error("Error deleting user", error);
        showToast('Gagal menghapus user', 'error');
      } finally {
        setIsLoading(false);
      }
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setNik('');
    setName('');
    setEmail('');
    setRole(roleFilter || UserRole.PESERTA);
    setPhone('');
    if (units.length > 0) setUnitId(units[0].id!);
  };

  const closeFormModal = () => {
    setIsFormModalOpen(false);
    setTimeout(resetForm, 300); // Reset after animation
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl md:text-2xl font-bold text-slate-900 line-clamp-1">{title}</h2>
        <button 
          onClick={() => { resetForm(); setIsFormModalOpen(true); }}
          className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 md:px-4 md:py-2 rounded-lg font-medium flex items-center gap-2 shadow-sm transition-colors text-sm md:text-base shrink-0"
        >
          <Plus size={18} /> <span className="hidden sm:inline">Tambah</span> {roleFilter === UserRole.PESERTA ? 'Peserta' : 'User'}
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider whitespace-nowrap">Nama / NIK</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider whitespace-nowrap">Role</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider whitespace-nowrap">Unit</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider whitespace-nowrap">Email/Phone</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-200">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 mr-3 overflow-hidden border border-slate-200 shrink-0">
                        {user.photo_user || user.photoBase64 ? (
                          <img src={user.photo_user || user.photoBase64} alt={user.name} className="w-full h-full object-cover" />
                        ) : (
                          <UserIcon size={18} />
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-slate-900">{user.name}</div>
                        <div className="text-xs text-slate-500">NIK: {user.nik}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                      ${user.role === UserRole.ADMIN ? 'bg-purple-100 text-purple-800' : 
                        user.role === UserRole.NOTULIS ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'}`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                    {units.find(u => u.id === user.unitId)?.name || '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                    <div>{user.email}</div>
                    <div className="text-xs">{user.phone}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex items-center justify-end gap-2">
                      <button 
                        onClick={() => handleEdit(user)} 
                        className="text-blue-600 hover:text-blue-900 p-2 hover:bg-blue-50 rounded-full transition-colors"
                        title="Edit Pengguna"
                      >
                        <Edit size={18} />
                      </button>
                      <button 
                        onClick={() => handleDeleteClick(user)} 
                        className="text-red-600 hover:text-red-900 p-2 hover:bg-red-50 rounded-full transition-colors"
                        title="Hapus Pengguna"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500 italic">
                    Belum ada data pengguna.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Form Modal */}
      <Modal isOpen={isFormModalOpen} onClose={closeFormModal}>
          <div className="p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Edit Pengguna' : 'Tambah Pengguna Baru'}
              </h3>
              <button onClick={closeFormModal} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">NIK (ID)</label>
                <input 
                  required 
                  type="text" 
                  value={nik} 
                  onChange={e => setNik(e.target.value)} 
                  className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nama Lengkap</label>
                <input 
                  required 
                  type="text" 
                  value={name} 
                  onChange={e => setName(e.target.value)} 
                  className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Role</label>
                  <select 
                    value={role} 
                    onChange={e => setRole(e.target.value as UserRole)} 
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none"
                    disabled={!!roleFilter}
                  >
                    <option value={UserRole.ADMIN}>Admin</option>
                    <option value={UserRole.NOTULIS}>Notulis</option>
                    <option value={UserRole.PESERTA}>Peserta</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Unit</label>
                  <select 
                    value={unitId} 
                    onChange={e => setUnitId(e.target.value)} 
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    {units.map(u => <option key={u.id} value={u.id!}>{u.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input 
                  required 
                  type="email" 
                  value={email} 
                  onChange={e => setEmail(e.target.value)} 
                  className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">No HP</label>
                <input 
                  type="tel" 
                  value={phone} 
                  onChange={e => setPhone(e.target.value)} 
                  className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                />
              </div>
              
              <div className="pt-4 flex justify-end gap-3">
                <button 
                  type="button" 
                  onClick={closeFormModal} 
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium transition-colors"
                  disabled={isLoading}
                >
                  Batal
                </button>
                <button 
                  type="submit" 
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium shadow-sm transition-colors flex items-center gap-2"
                  disabled={isLoading}
                >
                  {isLoading && <Loader2 className="animate-spin" size={16} />}
                  {editingId ? 'Update' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal isOpen={deleteModal.isOpen} onClose={() => setDeleteModal({ isOpen: false, id: null, name: '' })}>
          <div className="p-6">
            <div className="flex flex-col items-center text-center">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mb-4">
                <AlertTriangle className="text-red-600" size={24} />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Konfirmasi Hapus</h3>
              <p className="text-slate-500 text-sm mb-6">
                Apakah Anda yakin ingin menghapus pengguna <br/>
                <span className="font-semibold text-slate-900">"{deleteModal.name}"</span>?
                <br/>Tindakan ini tidak dapat dibatalkan.
              </p>
              
              <div className="flex w-full gap-3">
                <button 
                  onClick={() => setDeleteModal({ isOpen: false, id: null, name: '' })}
                  className="flex-1 px-4 py-2.5 bg-slate-100 text-slate-700 font-medium rounded-lg hover:bg-slate-200 transition-colors"
                  disabled={isLoading}
                >
                  Batal
                </button>
                <button 
                  onClick={confirmDelete}
                  className="flex-1 px-4 py-2.5 bg-red-600 text-white font-medium rounded-lg hover:bg-red-700 shadow-sm transition-colors flex justify-center items-center gap-2"
                  disabled={isLoading}
                >
                  {isLoading ? <Loader2 className="animate-spin" size={18} /> : <Trash2 size={18} />}
                  <span>Hapus</span>
                </button>
              </div>
            </div>
          </div>
      </Modal>
    </div>
  );
};

export default UserManager;