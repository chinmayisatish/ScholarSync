export type UserRole = 'student' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type EventMode = 'offline' | 'online' | 'hybrid';
export type EventStatus =
  | 'draft'
  | 'published'
  | 'registration_closed'
  | 'ongoing'
  | 'completed'
  | 'cancelled'
  | 'archived';

export type RegistrationStatus = 'confirmed' | 'waitlisted' | 'cancelled' | 'completed';
export type TaskPriority = 'high' | 'medium' | 'low';
export type TaskStatus = 'pending' | 'in_progress' | 'completed';
export type NotificationType =
  | 'registration'
  | 'reminder'
  | 'cancellation'
  | 'rescheduled'
  | 'waitlist'
  | 'certificate'
  | 'announcement';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  studentId: string;
  collegeName: string;
  department: string;
  semester: number;
  phone: string;
  role: UserRole;
  accountStatus: AccountStatus;
  emailVerified: boolean;
  notificationPrefs: {
    eventReminders: boolean;
    announcements: boolean;
    certificates: boolean;
    waitlistUpdates: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export interface EventCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
}

export interface AgendaItem {
  time: string;
  title: string;
  speaker?: string;
}

export interface SpeakerInfo {
  name: string;
  role: string;
  organization: string;
}

export interface AcademicEvent {
  id: string;
  title: string;
  slug: string;
  categoryId: string;
  categoryName?: string;
  department: string;
  organizer: string;
  description: string;
  objectives: string[];
  speakers: SpeakerInfo[];
  agenda: AgendaItem[];
  coverImageUrl: string;
  coverVariant?: 'photo' | 'editorial';
  startAt: string;
  endAt: string;
  registrationDeadline: string;
  venue: string;
  eventMode: EventMode;
  meetingLink?: string;
  hasProtectedMeetingLink?: boolean;
  capacity: number;
  registeredCount?: number;
  waitlistCount?: number;
  remainingSeats?: number;
  eligibility: string;
  isPaid: boolean;
  priceInr: number;
  status: EventStatus;
  waitlistEnabled: boolean;
  certificateEnabled: boolean;
  cancellationPolicy: string;
  featured: boolean;
  isDemoData: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface RegistrationRecord {
  id: string;
  eventId: string;
  userId: string;
  registrationCode: string;
  status: RegistrationStatus;
  cancellationReason?: string;
  registeredAt: string;
  cancelledAt?: string;
  event?: AcademicEvent;
  student?: Pick<UserProfile, 'id' | 'fullName' | 'email' | 'studentId' | 'department' | 'semester'>;
  attendance?: AttendanceRecord | null;
  certificate?: CertificateRecord | null;
}

export interface AttendanceRecord {
  id: string;
  registrationId: string;
  eventId: string;
  checkedInAt: string;
  checkedInBy: string;
  checkedInByName?: string;
  attendanceStatus: 'present' | 'late';
}

export interface CertificateRecord {
  id: string;
  registrationId: string;
  eventId: string;
  userId: string;
  certificateCode: string;
  studentName: string;
  studentId: string;
  eventTitle: string;
  organizer: string;
  completionDate: string;
  issuedAt: string;
  issuedBy: string;
  issuedByName?: string;
  status: 'issued' | 'revoked';
  revokedReason?: string;
}

export interface StudyTask {
  id: string;
  userId: string;
  eventId?: string;
  eventTitle?: string;
  title: string;
  description: string;
  deadline: string;
  priority: TaskPriority;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  link?: string;
  createdAt: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  targetType: 'all' | 'department' | 'event';
  targetId?: string;
  targetLabel: string;
  createdBy: string;
  createdByName?: string;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface PlatformStats {
  totalEvents: number;
  publishedEvents: number;
  registeredStudents: number;
  completedEvents: number;
  certificatesIssued: number;
  totalRegistrations: number;
  attendanceRate: number;
  isDemoData: boolean;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}
