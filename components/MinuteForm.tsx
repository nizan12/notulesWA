import React, { useState, useEffect } from 'react';
import { Minute, MinuteStatus, User, Unit, Participant, AttendanceStatus, UserRole, Attachment } from '../types';
import { getUsers, getUnits, createUser, createUnit } from '../services/firestoreService';
import { sendWhatsAppInvitation } from '../services/notificationService';
import { 
  Save, X, Plus, Trash2, Users, UserPlus, ArrowLeft, 
  Paperclip, ExternalLink, FileText, Image as ImageIcon, 
  FileSpreadsheet, File, FileType, Search, Check, Building2,
  MessageCircle
} from 'lucide-react';
import Modal from './Modal';
import { useToast } from './Toast';

interface MinuteFormProps {
  initialData?: Minute;
  onSubmit: (data: Partial<Minute>) => Promise<void>;
  onCancel: () => void;
  isLoading: boolean;
  userUnitId?: string; // The unit ID of the current logged in Notulis
  readOnly?: boolean;
}

const MinuteForm: React.FC<MinuteFormProps> = ({ initialData, onSubmit, onCancel, isLoading, userUnitId, readOnly = false }) => {
  // Local state for form fields
  const [title, setTitle] = useState(initialData?.title || '');
  const [date, setDate] = useState(initialData?.date || new Date().toISOString().split('T')[0]);
  const [location, setLocation] = useState(initialData?.location || '');
  const [content, setContent] = useState(initialData?.content || '');
  const [conclusion, setConclusion] = useState(initialData?.conclusion || '');
  const [status, setStatus] = useState<MinuteStatus>(initialData?.status || MinuteStatus.DRAFT);
  const [unitId, setUnitId] = useState(initialData?.unitId || userUnitId || '');
  const [participants, setParticipants] = useState<Participant[]>(initialData?.participants || []);
  const [attachments, setAttachments] = useState<Attachment[]>(initialData?.attachments || []);
  
  // State for new attachment input
  const [newAttachment, setNewAttachment] = useState({ fileName: '', filePath: '' });
  const [isAttachmentUploading, setIsAttachmentUploading] = useState(false);

  // Mock data for selections
  const [users, setUsers] = useState<User[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);

  // State for creating new user on the fly
  const [isNewUserModalOpen, setIsNewUserModalOpen] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', nik: '', email: '', phone: '' });
  const [newUserUnitId, setNewUserUnitId] = useState('');
  const [isAddingNewUnit, setIsAddingNewUnit] = useState(false);
  const [newUnitNameForUser, setNewUnitNameForUser] = useState('');

  // State for Searching Participants
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [participantSearchTerm, setParticipantSearchTerm] = useState('');
  
  // Notification State
  const [isSendingNotif, setIsSendingNotif] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [fetchedUsers, fetchedUnits] = await Promise.all([
          getUsers(),
          getUnits()
        ]);
        
        setUsers(fetchedUsers);
        setUnits(fetchedUnits);
        
        // If not editing and user has a unit, ensure it is selected
        if (!initialData && userUnitId) {
            setUnitId(userUnitId);
        } else if(!unitId && fetchedUnits.length > 0) {
          setUnitId(fetchedUnits[0].id || '');
        }
      } catch (error) {
        console.error("Failed to fetch form data", error);
      }
    };

    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    
    // 1. Submit Data to Firestore
    try {
      await onSubmit({
        title,
        date,
        location,
        content,
        conclusion,
        status,
        unitId,
        participants,
        attachments
      });
      showToast('Notulen berhasil disimpan');
    } catch (error) {
      showToast('Gagal menyimpan notulen', 'error');
      return;
    }

    // 2. Handle WhatsApp Notifications
    // Only send if not readOnly (already checked) and we have participants
    if (participants.length > 0) {
      setIsSendingNotif(true);
      
      // Identify NEW participants
      // If initialData exists, filter out those who were already there.
      // If creating new, all are new.
      const initialParticipantIds = new Set(initialData?.participants?.map(p => p.userId) || []);
      const newParticipants = participants.filter(p => !initialParticipantIds.has(p.userId));

      if (newParticipants.length > 0) {
        console.log(`Found ${newParticipants.length} new participants to notify.`);
        
        // Find unit name for the message
        const unitName = units.find(u => u.id === unitId)?.name;
        
        // Send notifications in parallel (or sequential if avoiding rate limits)
        let sentCount = 0;
        
        for (const p of newParticipants) {
          const userDetail = users.find(u => u.id === p.userId);
          
          if (userDetail && userDetail.phone) {
             const success = await sendWhatsAppInvitation(
               userDetail.phone, 
               userDetail.name, 
               {
                 title,
                 date,
                 location,
                 unitName
               }
             );
             if (success) sentCount++;
          }
        }
        
        if (sentCount > 0) {
          showToast(`Berhasil mengirim WhatsApp ke ${sentCount} peserta baru`, 'info');
        }
      }
      setIsSendingNotif(false);
    }
  };

  const addAllFromUnit = () => {
    if (!unitId) return;
    
    // Find users in current unit
    const unitUsers = users.filter(u => u.unitId === unitId);
    
    // Filter out users already added
    const currentParticipantIds = new Set(participants.map(p => p.userId));
    
    const newParticipants = unitUsers
      .filter(u => !currentParticipantIds.has(u.id!))
      .map(u => ({
        userId: u.id!,
        name: u.name,
        attendance: AttendanceStatus.TIDAK_HADIR
      }));

    if (newParticipants.length === 0) {
      showToast("Semua pengguna di unit ini sudah ditambahkan atau unit tidak memiliki pengguna", "info");
      return;
    }

    setParticipants([...participants, ...newParticipants]);
    showToast(`${newParticipants.length} peserta ditambahkan`, "success");
  };

  const handleCreateNewUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.name || !newUser.nik || !newUser.email) return;

    // Validation for unit
    if (isAddingNewUnit && !newUnitNameForUser.trim()) {
      showToast("Nama unit baru tidak boleh kosong", "error");
      return;
    }
    if (!isAddingNewUnit && !newUserUnitId) {
      showToast("Silakan pilih unit untuk peserta baru", "error");
      return;
    }

    try {
      let finalUnitId = newUserUnitId;

      // 1. Create Unit if needed
      if (isAddingNewUnit) {
          finalUnitId = await createUnit({ name: newUnitNameForUser });
          // Update local units list immediately
          const newUnitObj: Unit = { id: finalUnitId, name: newUnitNameForUser, createdAt: new Date() };
          setUnits([...units, newUnitObj]);
      }

      // 2. Create in Firestore
      const newId = await createUser({
        ...newUser,
        role: UserRole.PESERTA,
        unitId: finalUnitId,
        password: newUser.nik // Default password logic
      });

      // 3. Add to local users list
      const createdUser: User = {
        id: newId,
        ...newUser,
        role: UserRole.PESERTA,
        unitId: finalUnitId,
        createdAt: new Date()
      };
      setUsers([...users, createdUser]);

      // 4. Add to participants list immediately
      setParticipants([...participants, {
        userId: newId,
        name: createdUser.name,
        attendance: AttendanceStatus.TIDAK_HADIR
      }]);

      // 5. Reset and close modal
      setNewUser({ name: '', nik: '', email: '', phone: '' });
      setIsNewUserModalOpen(false);
      showToast("Peserta baru berhasil dibuat dan ditambahkan");
    } catch (error) {
      console.error("Failed to create user", error);
      showToast("Gagal membuat user baru", "error");
    }
  };

  // Logic to add a specific user from search
  const addSpecificUser = (user: User) => {
    // Check if already exists
    if (participants.some(p => p.userId === user.id)) {
      return; // Already added
    }

    setParticipants([...participants, {
      userId: user.id!,
      name: user.name,
      attendance: AttendanceStatus.TIDAK_HADIR
    }]);
  };

  const removeParticipant = (index: number) => {
    const newP = [...participants];
    newP.splice(index, 1);
    setParticipants(newP);
  };

  const updateParticipant = (index: number, field: keyof Participant, value: any) => {
    const newP = [...participants];
    newP[index] = { ...newP[index], [field]: value };
    setParticipants(newP);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check size limit (e.g. 1MB for Firestore document limit safety, although we can go a bit higher if careful)
    if (file.size > 1024 * 1024) {
      showToast("Ukuran file terlalu besar. Maksimal 1MB", "error");
      return;
    }

    setIsAttachmentUploading(true);
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const base64 = reader.result as string;
      setAttachments([...attachments, {
        fileName: file.name,
        filePath: base64, // Storing base64 directly
        uploadedAt: new Date().toISOString()
      }]);
      setIsAttachmentUploading(false);
      showToast("File berhasil diupload");
    };
    reader.onerror = (error) => {
      console.error("Error converting file to base64", error);
      setIsAttachmentUploading(false);
      showToast("Gagal memproses file", "error");
    };
  };

  const removeAttachment = (index: number) => {
    const newA = [...attachments];
    newA.splice(index, 1);
    setAttachments(newA);
  };

  // --- Helper Functions ---
  
  const getFileExtension = (path: string) => {
    // Simple check for base64 prefix
    if (path.startsWith('data:image')) return 'jpg'; 
    if (path.startsWith('data:application/pdf')) return 'pdf';
    return 'file';
  };

  const isImage = (path: string) => {
    return path.startsWith('data:image');
  };

  const getFileIcon = (path: string) => {
    if (path.startsWith('data:application/pdf')) {
      return <FileText className="text-red-500" size={24} />;
    }
    // Generic
    return <File className="text-slate-400" size={24} />;
  };

  const getUnitName = (uId?: string) => {
    if (!uId) return '-';
    return units.find(u => u.id === uId)?.name || 'Unknown Unit';
  };

  // Search Filter
  const filteredSearchUsers = users.filter(u => {
    const term = participantSearchTerm.toLowerCase();
    const unitName = getUnitName(u.unitId).toLowerCase();
    return (
      u.name.toLowerCase().includes(term) ||
      u.nik.includes(term) ||
      unitName.includes(term)
    );
  });

  return (
    <>
      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-full md:h-auto">
        <div className="p-4 md:p-6 border-b border-slate-200 flex justify-between items-center bg-slate-50 sticky top-0 z-10 md:static">
          <h2 className="text-lg md:text-xl font-bold text-slate-900 line-clamp-1">
            {readOnly ? 'Detail Notulen' : (initialData ? 'Edit Notulen' : 'Buat Notulen Baru')}
          </h2>
          <button type="button" onClick={onCancel} className="text-slate-400 hover:text-slate-600 p-1">
            <X size={24} />
          </button>
        </div>

        <div className="p-4 md:p-6 space-y-6 md:space-y-8 overflow-y-auto">
          
          {/* Basic Info */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Judul Rapat</label>
              <input 
                disabled={readOnly}
                required
                type="text" 
                value={title} 
                onChange={e => setTitle(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all disabled:bg-slate-100 disabled:text-slate-500"
                placeholder="Contoh: Rapat Koordinasi Mingguan"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Unit / Bagian</label>
              <select 
                disabled={readOnly}
                value={unitId}
                onChange={e => setUnitId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-slate-100 disabled:text-slate-500"
              >
                {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Tanggal</label>
              <input 
                disabled={readOnly}
                required
                type="date" 
                value={date} 
                onChange={e => setDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Lokasi</label>
              <input 
                disabled={readOnly}
                required
                type="text" 
                value={location} 
                onChange={e => setLocation(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-slate-100 disabled:text-slate-500"
                placeholder="Contoh: Ruang Meeting Lt. 2 / Google Meet"
              />
            </div>
          </section>

          {/* Content */}
          <section className="space-y-4 md:space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Isi Notulen</label>
              <textarea 
                disabled={readOnly}
                rows={8}
                value={content} 
                onChange={e => setContent(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm disabled:bg-slate-100 disabled:text-slate-500"
                placeholder="Catat poin-poin pembahasan di sini..."
              />
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Kesimpulan</label>
              <textarea 
                disabled={readOnly}
                rows={4}
                value={conclusion} 
                onChange={e => setConclusion(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-slate-100 disabled:text-slate-500"
                placeholder="Ringkasan dan tindak lanjut..."
              />
            </div>
          </section>

          {/* Attachments Section */}
          <section className="space-y-4">
            <label className="text-sm font-medium text-slate-700 flex items-center gap-2">
              <Paperclip size={16} /> Lampiran
            </label>
            
            {!readOnly && (
              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                <div className="flex flex-col gap-3">
                   <div className="relative">
                     <input 
                       type="file" 
                       id="file-upload"
                       className="hidden" 
                       onChange={handleFileUpload}
                       disabled={isAttachmentUploading}
                     />
                     <label 
                       htmlFor="file-upload"
                       className={`
                         flex items-center justify-center w-full px-4 py-8 border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors
                         ${isAttachmentUploading ? 'opacity-50 cursor-not-allowed' : ''}
                       `}
                     >
                        <div className="text-center">
                           <Paperclip className="mx-auto text-slate-400 mb-2" size={24} />
                           <span className="text-sm text-slate-600 font-medium">
                             {isAttachmentUploading ? 'Mengupload...' : 'Klik untuk Upload File (Max 1MB)'}
                           </span>
                           <p className="text-xs text-slate-400 mt-1">Gambar, PDF, Excel, Word</p>
                        </div>
                     </label>
                   </div>
                </div>
              </div>
            )}

            {/* Compact Grid for Attachments */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {attachments.map((att, idx) => (
                <div key={idx} className="relative group bg-white border border-slate-200 rounded-lg overflow-hidden hover:shadow-md transition-all">
                  
                  {isImage(att.filePath) ? (
                    // Fixed height h-28 for compact look
                    <div className="h-28 w-full bg-slate-100 relative overflow-hidden group-hover:opacity-90 transition-opacity">
                       <img 
                          src={att.filePath} 
                          alt={att.fileName} 
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = 'https://via.placeholder.com/150?text=Error';
                          }}
                       />
                       <div className="absolute top-1 right-1 bg-black/60 text-white p-0.5 rounded">
                         <ImageIcon size={12} />
                       </div>
                    </div>
                  ) : (
                    <div className="h-28 w-full bg-slate-50 flex items-center justify-center">
                       {getFileIcon(att.filePath)}
                    </div>
                  )}

                  <div className="p-2 border-t border-slate-100">
                    <div className="flex justify-between items-start">
                      <div className="flex-1 min-w-0 mr-1">
                        <h4 className="text-xs font-medium text-slate-900 truncate" title={att.fileName}>{att.fileName}</h4>
                        {/* Only show download link if it's base64/url */}
                        <a 
                          href={att.filePath} 
                          download={att.fileName}
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="text-[10px] text-blue-600 hover:underline flex items-center mt-0.5"
                        >
                          Download <ExternalLink size={8} className="ml-1" />
                        </a>
                      </div>
                      
                      {!readOnly && (
                        <button 
                          type="button"
                          onClick={() => removeAttachment(idx)}
                          className="text-slate-400 hover:text-red-500 p-1 rounded-full hover:bg-red-50 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {attachments.length === 0 && (
              <div className="p-6 md:p-8 border-2 border-dashed border-slate-200 rounded-lg text-center">
                <Paperclip className="mx-auto text-slate-300 mb-2" size={24} />
                <p className="text-sm text-slate-500 italic">Tidak ada lampiran.</p>
              </div>
            )}
          </section>

          {/* Participants Table */}
          <section className="space-y-4 pt-4 border-t border-slate-100">
            <div className="flex flex-col gap-3">
              <label className="text-sm font-medium text-slate-700">Daftar Peserta</label>
              {!readOnly && (
                <div className="flex flex-col sm:flex-row gap-2 w-full">
                  <button 
                    type="button" 
                    onClick={addAllFromUnit}
                    className="flex-1 sm:flex-none justify-center text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2.5 sm:py-2 rounded-lg font-medium flex items-center transition-colors"
                    title="Tambahkan semua user dari unit terpilih"
                  >
                    <Building2 size={14} className="mr-1.5" /> Pilih Semua dari Unit
                  </button>
                  <button 
                    type="button" 
                    onClick={() => {
                       setNewUserUnitId(unitId || (units.length > 0 ? units[0].id! : ''));
                       setIsAddingNewUnit(false);
                       setNewUnitNameForUser('');
                       setIsNewUserModalOpen(true);
                    }}
                    className="flex-1 sm:flex-none justify-center text-xs bg-green-50 hover:bg-green-100 text-green-700 px-3 py-2.5 sm:py-2 rounded-lg font-medium flex items-center transition-colors"
                  >
                    <UserPlus size={14} className="mr-1.5" /> Daftar Peserta Baru
                  </button>
                  <button 
                    type="button" 
                    onClick={() => { setIsSearchModalOpen(true); setParticipantSearchTerm(''); }}
                    className="flex-1 sm:flex-none justify-center text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-2.5 sm:py-2 rounded-lg font-medium flex items-center transition-colors shadow-sm"
                  >
                    <Search size={14} className="mr-1.5" /> Cari & Tambah Peserta
                  </button>
                </div>
              )}
            </div>
            
            <div className="border border-slate-200 rounded-lg overflow-hidden w-full">
              <div className="overflow-x-auto w-full">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase whitespace-nowrap">Nama Peserta</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase whitespace-nowrap w-40">Status Kehadiran</th>
                      {!readOnly && <th className="px-4 py-3 w-10"></th>}
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-200">
                    {participants.map((p, idx) => {
                       // Find rich user data if available
                       const userDetails = users.find(u => u.id === p.userId);
                       const unitName = getUnitName(userDetails?.unitId);
  
                       return (
                        <tr key={idx}>
                          <td className="px-4 py-3">
                             <div className="min-w-[150px]">
                               <span className="text-sm font-medium text-slate-900 block truncate">{p.name}</span>
                               {userDetails && (
                                 <span className="text-xs text-slate-500 block truncate">
                                   {userDetails.nik} • {unitName}
                                 </span>
                               )}
                             </div>
                          </td>
                          <td className="px-4 py-3">
                            {readOnly ? (
                              <span className={`text-sm font-medium whitespace-nowrap ${p.attendance === AttendanceStatus.HADIR ? 'text-green-700' : 'text-slate-500'}`}>
                                {p.attendance === AttendanceStatus.HADIR ? 'Hadir' : 'Tidak Hadir'}
                              </span>
                            ) : (
                              <select 
                                value={p.attendance}
                                onChange={e => updateParticipant(idx, 'attendance', e.target.value)}
                                className={`w-full p-2 border border-slate-300 bg-white rounded text-sm focus:ring-1 focus:ring-blue-500
                                  ${p.attendance === AttendanceStatus.HADIR ? 'text-green-700 font-medium' : 'text-slate-500'}
                                `}
                              >
                                <option value={AttendanceStatus.HADIR}>Hadir</option>
                                <option value={AttendanceStatus.TIDAK_HADIR}>Tidak Hadir</option>
                              </select>
                            )}
                          </td>
                          {!readOnly && (
                            <td className="px-4 py-3 text-center">
                              <button 
                                type="button" 
                                onClick={() => removeParticipant(idx)}
                                className="text-red-400 hover:text-red-600 p-1"
                              >
                                <Trash2 size={16} />
                              </button>
                            </td>
                          )}
                        </tr>
                       );
                    })}
                    {participants.length === 0 && (
                      <tr>
                        <td colSpan={readOnly ? 2 : 3} className="px-4 py-8 text-center text-sm text-slate-400 italic">
                          Belum ada peserta yang ditambahkan.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Status */}
          <section className="flex flex-col sm:flex-row items-start sm:items-center gap-3 pt-4 border-t border-slate-100">
             <label className="text-sm font-medium text-slate-700">Status Dokumen:</label>
             <div className="flex bg-slate-100 p-1 rounded-lg">
               <button
                 type="button"
                 disabled={readOnly}
                 onClick={() => setStatus(MinuteStatus.DRAFT)}
                 className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${status === MinuteStatus.DRAFT ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'} ${!readOnly && 'hover:text-slate-700'}`}
               >
                 Draft
               </button>
               <button
                 type="button"
                 disabled={readOnly}
                 onClick={() => setStatus(MinuteStatus.FINAL)}
                 className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${status === MinuteStatus.FINAL ? 'bg-green-500 text-white shadow-sm' : 'text-slate-500'} ${!readOnly && 'hover:text-slate-700'}`}
               >
                 Final
               </button>
             </div>
          </section>

        </div>

        <div className="px-4 md:px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end space-x-3 sticky bottom-0 z-10 md:static shadow-inner md:shadow-none">
          <button 
            type="button"
            onClick={onCancel}
            disabled={isLoading || isSendingNotif}
            className="flex-1 sm:flex-none justify-center px-4 py-2.5 sm:py-2 text-slate-700 font-medium hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-2"
          >
            {readOnly && <ArrowLeft size={18} />}
            <span>{readOnly ? 'Kembali' : 'Batal'}</span>
          </button>
          {!readOnly && (
            <button 
              type="submit"
              disabled={isLoading || isSendingNotif}
              className="flex-1 sm:flex-none justify-center px-6 py-2.5 sm:py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg shadow-sm flex items-center space-x-2 transition-all disabled:opacity-70"
            >
              <Save size={18} />
              <span>{isLoading || isSendingNotif ? 'Memproses...' : 'Simpan'}</span>
            </button>
          )}
        </div>
      </form>

      {/* Modal Search Participants */}
      <Modal isOpen={isSearchModalOpen} onClose={() => setIsSearchModalOpen(false)}>
        <div className="flex flex-col h-full max-h-[80vh]">
            <div className="p-4 border-b border-slate-200 flex justify-between items-center shrink-0">
               <h3 className="text-lg font-bold text-slate-900">Cari Peserta</h3>
               <button onClick={() => setIsSearchModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                 <X size={20} />
               </button>
            </div>
            
            <div className="p-4 bg-slate-50 border-b border-slate-200 shrink-0">
               <div className="relative">
                 <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
                 <input 
                   autoFocus
                   type="text" 
                   placeholder="Cari berdasarkan Nama, NIK, atau Unit..."
                   value={participantSearchTerm}
                   onChange={e => setParticipantSearchTerm(e.target.value)}
                   className="w-full pl-10 pr-4 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                 />
               </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1 min-h-[300px]">
               {filteredSearchUsers.length === 0 ? (
                 <div className="text-center py-8 text-slate-500">Tidak ditemukan peserta yang cocok.</div>
               ) : (
                 filteredSearchUsers.map(u => {
                   const isAdded = participants.some(p => p.userId === u.id);
                   const unitName = getUnitName(u.unitId);

                   return (
                     <div key={u.id} className="flex items-center justify-between p-3 hover:bg-slate-50 rounded-lg transition-colors border border-transparent hover:border-slate-200">
                        <div className="flex items-center gap-3 overflow-hidden">
                           <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-500 text-xs font-bold overflow-hidden shrink-0">
                              {u.photo_user || u.photoBase64 ? <img src={u.photo_user || u.photoBase64} className="w-full h-full object-cover"/> : u.name.charAt(0)}
                           </div>
                           <div className="min-w-0">
                             <div className="text-sm font-semibold text-slate-900 truncate">{u.name}</div>
                             <div className="text-xs text-slate-500 flex gap-2 items-center flex-wrap">
                               <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 shrink-0">{u.nik}</span>
                               <span className="flex items-center gap-1 truncate"><Building2 size={10}/> {unitName}</span>
                             </div>
                           </div>
                        </div>
                        
                        {isAdded ? (
                          <span className="flex items-center text-green-600 text-xs font-medium px-3 py-1.5 bg-green-50 rounded-full border border-green-100 shrink-0">
                            <Check size={12} className="mr-1" /> Ditambahkan
                          </span>
                        ) : (
                          <button 
                            onClick={() => addSpecificUser(u)}
                            className="flex items-center text-blue-600 text-xs font-medium px-3 py-1.5 bg-blue-50 hover:bg-blue-100 rounded-full border border-blue-100 transition-colors shrink-0"
                          >
                            <Plus size={12} className="mr-1" /> Tambah
                          </button>
                        )}
                     </div>
                   );
                 })
               )}
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-between items-center text-xs text-slate-500 shrink-0">
               <span>{filteredSearchUsers.length} pengguna</span>
               <button onClick={() => setIsSearchModalOpen(false)} className="px-4 py-2 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 text-slate-700">
                 Selesai
               </button>
            </div>
        </div>
      </Modal>

      {/* Modal New User */}
      <Modal isOpen={isNewUserModalOpen} onClose={() => setIsNewUserModalOpen(false)}>
          <div className="p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-slate-900">Daftar Peserta Baru</h3>
              <button onClick={() => setIsNewUserModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateNewUser} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">NIK (Password)</label>
                <input 
                  required 
                  type="text" 
                  value={newUser.nik} 
                  onChange={e => setNewUser({...newUser, nik: e.target.value})} 
                  className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                  placeholder="Nomor Induk Kependudukan"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nama Lengkap</label>
                <input 
                  required 
                  type="text" 
                  value={newUser.name} 
                  onChange={e => setNewUser({...newUser, name: e.target.value})} 
                  className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                  placeholder="Nama Peserta"
                />
              </div>
              
              {/* Unit Selection with "Add New Unit" Feature */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Unit / Bagian</label>
                {isAddingNewUnit ? (
                   <div className="flex gap-2">
                     <input
                       type="text"
                       value={newUnitNameForUser}
                       onChange={(e) => setNewUnitNameForUser(e.target.value)}
                       className="flex-1 px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                       placeholder="Masukkan Nama Unit Baru"
                       autoFocus
                     />
                     <button
                       type="button"
                       onClick={() => setIsAddingNewUnit(false)}
                       className="px-3 py-2 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition-colors text-sm font-medium"
                     >
                       Batal
                     </button>
                   </div>
                ) : (
                  <div className="flex gap-2">
                    <select
                      value={newUserUnitId}
                      onChange={(e) => setNewUserUnitId(e.target.value)}
                      className="flex-1 px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => { setIsAddingNewUnit(true); setNewUnitNameForUser(''); }}
                      className="px-3 py-2 bg-blue-50 text-blue-600 border border-blue-100 rounded-lg hover:bg-blue-100 flex items-center gap-1 transition-colors whitespace-nowrap"
                      title="Buat Unit Baru"
                    >
                      <Plus size={16} /> <span className="text-xs font-semibold">Unit Baru</span>
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input 
                  required 
                  type="email" 
                  value={newUser.email} 
                  onChange={e => setNewUser({...newUser, email: e.target.value})} 
                  className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                  placeholder="email@example.com"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">No HP (WhatsApp)</label>
                <input 
                  required 
                  type="tel" 
                  value={newUser.phone} 
                  onChange={e => setNewUser({...newUser, phone: e.target.value})} 
                  className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                  placeholder="08xxxxxxxxxx"
                />
              </div>

              <div className="pt-2">
                 <p className="text-xs text-slate-500 mb-4">
                   User akan ditambahkan ke Unit yang dipilih dan otomatis masuk ke daftar peserta.
                 </p>
                 <button type="submit" className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-2 rounded-lg transition-colors">
                   Simpan & Tambahkan
                 </button>
              </div>
            </form>
          </div>
      </Modal>
    </>
  );
};

export default MinuteForm;