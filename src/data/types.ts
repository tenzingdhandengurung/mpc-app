// These shapes mirror the Firestore collections in BUILD_PLAN.md section 4,
// so swapping the sample data for Firebase later is a like-for-like change.

export type Role = 'member' | 'coach' | 'admin';

export interface Member {
  id: string;
  name: string; // "Sneha R."
  firstName: string; // used in "HEY, SNEHA"
  initials: string;
  email: string;
  role: Role;
  coachId?: string; // set when role is coach
  streak: number;
  totalCheckins: number;
  lastAttendedDay?: string; // yyyy-mm-dd, used to grow the streak once per day
  goalRewardId?: string;
  tag?: string; // small note the coach sees, e.g. "First class"
}

export interface Coach {
  id: string;
  name: string;
  bio?: string;
}

export interface GymClass {
  id: string;
  type: 'HYROX' | 'S&C' | 'Athlete';
  title: string;
  coachId: string;
  start: string; // ISO date-time
  durationMin: number;
  capacity: number;
  whatToExpect: string[];
  cancelHoursBefore: number; // free cancel until this many hours before start
}

export type BookingStatus = 'booked' | 'waitlist' | 'cancelled' | 'attended';

export interface Booking {
  id: string;
  memberId: string;
  classId: string;
  status: BookingStatus;
  createdAt: string;
}

export type CheckinStatus = 'pending' | 'confirmed' | 'rejected';

export interface Checkin {
  id: string;
  memberId: string;
  classId: string;
  time: string;
  brandId: string;
  coins: number;
  status: CheckinStatus;
  confirmedBy?: string;
  confirmedAt?: string;
}

export interface Brand {
  id: string;
  name: string;
  color: string;
  active: boolean;
  note?: string; // short line on the check-in card, e.g. "Challenge live"
}

export interface Reward {
  id: string;
  brandId: string;
  name: string;
  price: number;
  endsAt: string;
}

export interface ClassConfirmation {
  classId: string;
  confirmedBy: string;
  confirmedAt: string;
}

// Stand-in for push notifications until Firebase is connected.
export interface AppNotice {
  id: string;
  memberId: string;
  text: string;
  at: string;
  read: boolean;
}

export interface AppState {
  version: number;
  members: Member[];
  coaches: Coach[];
  classes: GymClass[];
  bookings: Booking[];
  checkins: Checkin[];
  brands: Brand[];
  wallets: Record<string, number>; // key: `${memberId}_${brandId}`
  rewards: Reward[];
  confirmations: ClassConfirmation[];
  notices: AppNotice[];
  sessionMemberId: string | null;
}
