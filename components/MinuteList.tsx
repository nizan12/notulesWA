import React, { useState } from 'react';
import { Minute, MinuteStatus, UserRole } from '../types';
import { Calendar, MapPin, Users, ChevronRight, FileClock, Download, Filter, Search } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface MinuteListProps {
  minutes: Minute[];
  onView: (minute: Minute) => void;
  onCreate: () => void;
  userRole: UserRole;
}

const MinuteList: React.FC<MinuteListProps> = ({ minutes, onView, onCreate, userRole }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Filtering Logic
  const filteredMinutes = minutes.filter(minute => {
    const matchSearch = minute.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                        minute.content.toLowerCase().includes(searchTerm.toLowerCase());
    const matchStart = startDate ? minute.date >= startDate : true;
    const matchEnd = endDate ? minute.date <= endDate : true;
    return matchSearch && matchStart && matchEnd;
  });

  const handleDownloadPDF = (minute: Minute, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent card click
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

    // Capture the final position after the table
    const tableFinalY = (doc as any).lastAutoTable.finalY;

    // Attachments List
    if (minute.attachments && minute.attachments.length > 0) {
      doc.text("Lampiran:", 14, tableFinalY + 10);
      minute.attachments.forEach((att, index) => {
        const text = `- ${att.fileName} (${att.filePath})`;
        doc.text(text, 20, tableFinalY + 17 + (index * 7));
      });
    }

    doc.save(`Notulen-${minute.title.replace(/\s+/g, '-')}.pdf`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Daftar Notulen</h2>
          <p className="text-slate-500 mt-1">
            {userRole === UserRole.ADMIN ? 'Seluruh notulen rapat (Read Only)' : 'Kelola data notulen rapat'}
          </p>
        </div>
        {userRole === UserRole.NOTULIS && (
          <button 
            onClick={onCreate}
            className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg font-medium shadow-sm transition-all flex items-center gap-2"
          >
            <span className="text-lg">+</span> Tambah Notulen
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-end md:items-center">
        <div className="flex-1 w-full">
          <label className="block text-xs font-medium text-slate-500 mb-1">Cari Notulen</label>
          <div className="relative">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
            <input 
              type="text"
              placeholder="Judul atau isi rapat..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
        </div>
        <div className="w-full md:w-auto">
          <label className="block text-xs font-medium text-slate-500 mb-1">Dari Tanggal</label>
          <input 
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </div>
        <div className="w-full md:w-auto">
          <label className="block text-xs font-medium text-slate-500 mb-1">Sampai Tanggal</label>
          <input 
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </div>
        <div className="flex items-center justify-center h-10 w-10 bg-slate-100 rounded-lg text-slate-500 mt-auto">
          <Filter size={20} />
        </div>
      </div>

      {filteredMinutes.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center">
          <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <FileClock className="text-slate-400" size={32} />
          </div>
          <h3 className="text-lg font-medium text-slate-900">Tidak ada notulen ditemukan</h3>
          <p className="text-slate-500 mt-1 max-w-sm mx-auto">
             Coba sesuaikan filter pencarian atau tanggal.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredMinutes.map((minute) => (
            <div 
              key={minute.id}
              onClick={() => onView(minute)}
              className="group bg-white rounded-xl border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all cursor-pointer overflow-hidden flex flex-col h-full"
            >
              <div className="p-5 flex-1">
                <div className="flex justify-between items-start mb-3">
                  <span className={`
                    inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
                    ${minute.status === MinuteStatus.FINAL 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-amber-100 text-amber-800'}
                  `}>
                    {minute.status === MinuteStatus.FINAL ? 'Final' : 'Draft'}
                  </span>
                  <button 
                    onClick={(e) => handleDownloadPDF(minute, e)}
                    className="text-slate-400 hover:text-blue-600 transition-colors"
                    title="Download PDF"
                  >
                    <Download size={18} />
                  </button>
                </div>
                
                <h3 className="text-lg font-semibold text-slate-900 mb-2 group-hover:text-blue-600 transition-colors line-clamp-2">
                  {minute.title}
                </h3>
                
                <div className="space-y-2 mt-4">
                  <div className="flex items-center text-sm text-slate-500">
                    <Calendar size={14} className="mr-2 text-slate-400" />
                    <span>{minute.date}</span>
                  </div>
                  <div className="flex items-center text-sm text-slate-500">
                    <MapPin size={14} className="mr-2 text-slate-400" />
                    <span className="truncate">{minute.location}</span>
                  </div>
                  <div className="flex items-center text-sm text-slate-500">
                    <Users size={14} className="mr-2 text-slate-400" />
                    <span>{minute.participants?.length || 0} Peserta</span>
                  </div>
                </div>
              </div>
              
              <div className="bg-slate-50 px-5 py-3 border-t border-slate-100 flex justify-between items-center text-xs font-medium text-slate-500">
                <span>Created: {minute.createdAt ? new Date(minute.createdAt).toLocaleDateString() : '-'}</span>
                <ChevronRight size={16} className="text-slate-400 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MinuteList;