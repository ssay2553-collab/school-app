export type UserRole = "admin" | "teacher" | "parent" | "student" | "staff";
export type PermissionLevel = "full" | "view" | "edit" | "deny";

export interface User {
  uid: string;
  username?: string;
  pin?: string;
  email?: string;
  fullName?: string;
  displayName?: string;
  name?: string;
  className?: string;
  profile: {
    firstName: string;
    lastName: string;
    fullName?: string;
    classId?: string;
    className?: string;
    email?: string;
    phone?: string;
    gender?: string;
    profileImage?: string;
    emergencyPhone?: string;
    parentPhone?: string;
    parentName?: string;
    parent2Name?: string;
    parent2Phone?: string;
  };
  role: UserRole;
  adminRole?: string;
  classes?: string[];
  subjects?: string[];
  classTeacherOf?: string;
  classId?: string;
  previousClassId?: string;
  assignedRoles?: string[];
  departmentHeadOf?: string;
  isTeacherOnDuty?: boolean;
  teacherOnDutyExpiresAt?: any;
  childrenIds?: string[];
  parentUids?: string[];
  parentLinkCode?: string;
  canCreateNews?: boolean;
  permissions?: Record<string, PermissionLevel>;
  signupCode?: string;
  secretCode?: string;
  resetPassword?: string;
  tempPassword?: string;
  dateOfBirth?: any;
  walletBalance?: number;
  dailyArrears?: number;
  termArrears?: Record<string, number>;
  onScholarship?: boolean;
  onDiscount?: boolean;
  discountAmount?: number;
  takesBus?: boolean;
  busLocation?: string;
  isFeeding?: boolean;
  takesExtraClasses?: boolean;
  status: "active" | "archived" | "disabled" | string;
  archivedAt?: any;
  archivedInYear?: string;
}

export const roles: { name: string; role: UserRole; icon: string }[] = [
  { name: "Admins", role: "admin", icon: "shield-checkmark" },
  { name: "Teachers", role: "teacher", icon: "people" },
  { name: "Staff", role: "staff", icon: "briefcase" },
  { name: "Parents", role: "parent", icon: "home" },
  { name: "Students", role: "student", icon: "school" },
];

export const PERMISSION_KEYS = [
  { key: "manage-fees", label: "Manage Fees & Billing" },
  { key: "manage-sales", label: "Financial Records (Sales)" },
  { key: "expenditure", label: "Expenditure Management" },
  { key: "staff-payroll", label: "Staff Payroll" },
  { key: "manage-users", label: "User Management" },
  { key: "feeding", label: "Feeding Recording" },
  { key: "record-bus-fee", label: "Bus Fee Recording" },
  { key: "record-extra-classes", label: "Extra Classes Recording" },
  { key: "attendance", label: "Attendance Management" },
  { key: "timetables", label: "Timetable Management" },
  { key: "academic-calendar", label: "Academic Calendar" },
  { key: "assignments", label: "Assignments & Homework" },
];

export const PERMISSION_LEVELS: { label: string; value: PermissionLevel }[] = [
  { label: "Full Control", value: "full" },
  { label: "View Only", value: "view" },
  { label: "Can Edit", value: "edit" },
  { label: "Deny Access", value: "deny" },
];

export type AssignmentModalType =
  | "none"
  | "assign_as"
  | "class_teacher"
  | "dept_head"
  | "permissions"
  | "other"
  | "edit_profile"
  | "upgrade_staff"
  | "manage_classes"
  | "manage_subjects"
  | "promote_repeat";

export interface AssignmentModalState {
  type: AssignmentModalType;
  target: User | null;
}
