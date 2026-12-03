export interface SchoolClosureConfig {
  schoolOpenTime: string; // HH:mm 24-hour format (default "06:00")
  schoolClosedTime: string; // HH:mm 24-hour format (default "15:30")
  isClosed: boolean; // Manual override toggle
  closureNote?: string;
  updatedAt?: any;
  updatedBy?: string;
}

export interface PickupStudent {
  id: string;
  name: string;
  className?: string;
  photoURL?: string;
}

export interface PickupVerifiedBy {
  uid: string;
  name: string;
  role: string;
  verifiedAt: any;
}

export interface PickupSession {
  id: string;
  code: string; // 6-digit numeric string
  schoolId: string;
  parentUid: string;
  parentName: string;
  parentPhone?: string;
  collectorName: string; // Name of person coming for child
  studentIds: string[];
  students: PickupStudent[];
  status: "ACTIVE" | "COMPLETED" | "EXPIRED" | "CANCELLED";
  createdAt: any;
  expiresAt: any;
  verifiedBy?: PickupVerifiedBy;
}
