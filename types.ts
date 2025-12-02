// Enum mapping from SQL 'role'
export enum UserRole {
  ADMIN = 'admin',
  NOTULIS = 'notulis',
  PESERTA = 'peserta'
}

// Enum mapping from SQL 'status'
export enum MinuteStatus {
  DRAFT = 'draft',
  FINAL = 'final'
}

// Enum mapping from SQL 'kehadiran'
export enum AttendanceStatus {
  HADIR = 'hadir',
  TIDAK_HADIR = 'tidak_hadir'
}

// Collection: 'units'
export interface Unit {
  id?: string;
  name: string; // nama_unit
  createdAt: any;
}

// Collection: 'users'
export interface User {
  id?: string; // firebase auth uid or auto-id
  nik: string;
  name: string;
  email: string;
  role: UserRole;
  unitId?: string; // Foreign Key to Unit (optional for Admin)
  phone?: string; // no_hp
  password?: string; // storing plain text for demo/requirement "password is NIK"
  photoBase64?: string; // Use standard naming internally if preferred, or photo_user mapping
  photo_user?: string; // Requirement requested photo_user
  createdAt: any;
}

// Sub-structure for Minutes (replacing 'notulen_peserta' table)
export interface Participant {
  userId: string;
  name: string; // Cached name for display
  attendance: AttendanceStatus;
}

// Sub-structure for Minutes (replacing 'lampiran' table)
export interface Attachment {
  fileName: string; // nama_file
  filePath: string; // file_path (url or storage path)
  uploadedAt: string; // ISO string
}

// Collection: 'minutes' (replacing 'notulen' table)
export interface Minute {
  id?: string;
  title: string; // judul_rapat
  date: string; // tanggal (ISO Date string YYYY-MM-DD)
  location: string; // lokasi
  content: string; // isi_notulen
  conclusion: string; // kesimpulan
  status: MinuteStatus;
  authorId: string; // user_id (The Notulis)
  unitId: string; // unit_id (The Unit holding the meeting)
  participants: Participant[]; // Embedded array instead of 'notulen_peserta' table
  attachments: Attachment[]; // Embedded array instead of 'lampiran' table
  createdAt: any; // Firestore Timestamp
  updatedAt?: any; // Firestore Timestamp
}