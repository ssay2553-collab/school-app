import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocsFromServer,
  query,
  where,
  writeBatch,
  increment,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { useAuth } from '../../contexts/AuthContext';
import { useAcademicConfig } from '../useAcademicConfig';
import { useToast } from '../../contexts/ToastContext';
import { getTeacherClasses, isClassTeacher, sortClasses } from '../../lib/classHelpers';
import { AppUser } from '../../types/users';
import moment from 'moment';
import { sendNotification } from '../../src/services/notificationService';
import { SCHOOL_CONFIG } from '../../constants/Config';
import { normalizeCategory } from '../../constants/tierPermissions';

export const useDailyAttendance = (initialClassId: string | null, initialDate: string) => {
  const { appUser } = useAuth();
  const acadConfig = useAcademicConfig();
  const { showToast } = useToast();

  const [students, setStudents] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [classId, setClassId] = useState<string | null>(initialClassId);
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [availableClasses, setAvailableClasses] = useState<{ id: string; name: string; classTeacherId?: string }[]>([]);
  const [localAttendance, setLocalAttendance] = useState<Record<string, any>>({});
  const [serverAttendance, setServerAttendance] = useState<Record<string, any>>({});
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  const currentYearNum = new Date().getFullYear();
  const currentMonthNum = new Date().getMonth(); // 0-indexed (0 is Jan, 7 is Aug)
  const defaultYear = currentMonthNum >= 7
    ? `${currentYearNum}/${currentYearNum + 1}`
    : `${currentYearNum - 1}/${currentYearNum}`;

  const academicYear = (acadConfig.academicYear || "").trim() || defaultYear;
  const term = (acadConfig.currentTerm || "").trim() || "Term 1";

  const hasUnsavedChanges = useMemo(() => {
    const localKeys = Object.keys(localAttendance);
    const serverKeys = Object.keys(serverAttendance);

    // Check if any status in local is different from server
    for (const uid of localKeys) {
      if (localAttendance[uid]?.status !== serverAttendance[uid]?.status) return true;
    }

    // Check if any status in server is missing or different in local
    for (const uid of serverKeys) {
      if (serverAttendance[uid]?.status !== localAttendance[uid]?.status) return true;
    }

    return false;
  }, [localAttendance, serverAttendance]);

  const isOfficialClassTeacher = useMemo(() => {
    if (!classId || !appUser) return false;
    return isClassTeacher(appUser, classId);
  }, [classId, appUser]);

  useEffect(() => {
    if (!appUser) return;
    const loadClasses = async () => {
      try {
        let q;
        const userRole = (appUser.role || "").toLowerCase();
        const isTeacherOnDutyActive = !!(appUser as any)?.isTeacherOnDuty;

        if (userRole === "admin" || userRole === "superadmin" || isTeacherOnDutyActive) {
          q = query(collection(db, "classes"));
        } else {
          const teacherClasses = getTeacherClasses(appUser);
          if (teacherClasses.length === 0) {
            setLoading(false);
            return;
          }
          q = query(collection(db, "classes"), where("__name__", "in", teacherClasses.slice(0, 30)));
        }
        const snap = await getDocsFromServer(q);
        if (!isMounted.current) return;
        const list = snap.docs.map(d => ({
          id: d.id,
          name: (d.data() as any).name || d.id,
          classTeacherId: (d.data() as any).classTeacherId
        }));
        const sorted = sortClasses(list);
        setAvailableClasses(sorted);
        if (sorted.length > 0 && !classId) {
          setClassId(sorted[0].id);
        }
      } catch (e) {
        if (isMounted.current) console.error("Load classes error:", e);
      }
    };
    loadClasses();
  }, [appUser, classId]);

  const fetchStudents = useCallback(async () => {
    if (!classId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const q = query(
        collection(db, "users"),
        where("role", "==", "student"),
        where("classId", "==", classId)
      );
      const snap = await getDocsFromServer(q);
      if (!isMounted.current) return;
      const data = snap.docs
        .map((d: any) => ({ uid: d.id, ...(d.data() as any) }))
        .filter((d: any) => ["active", "pending_activation"].includes(d.status))
        .sort((a: any, b: any) => (a.profile?.firstName || "").localeCompare(b.profile?.firstName || ""));
      setStudents(data);
    } catch (e) {
      if (isMounted.current) console.error("Fetch students error:", e);
    } finally {
      if (isMounted.current) setLoading(false);
    }
  }, [classId]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  useEffect(() => {
    if (!classId || !academicYear || !term || !selectedDate) return;

    setServerAttendance({});
    setLocalAttendance({});

    const loadAttendance = async () => {
      try {
        const cleanYear = academicYear.replace(/\//g, "-");
        const cleanTerm = term.replace(/\s/g, "");
        const attendanceId = `${classId}_${cleanYear}_${cleanTerm}_${selectedDate}`;
        const ref = doc(db, "attendance", attendanceId);
        const snap = await getDoc(ref);

        if (!isMounted.current) return;

        if (snap.exists()) {
          const data = snap.data() as any;
          setServerAttendance(data.students || {});
          setLocalAttendance(data.students || {});
        } else {
          // Fallback: Query by classId and date to find records that might have been saved under a different term/year ID
          const q = query(
            collection(db, "attendance"),
            where("classId", "==", classId),
            where("date", "==", selectedDate)
          );
          const querySnap = await getDocsFromServer(q);
          if (!isMounted.current) return;
          if (!querySnap.empty) {
            const data = querySnap.docs[0].data() as any;
            setServerAttendance(data.students || {});
            setLocalAttendance(data.students || {});
          } else {
            setServerAttendance({});
            setLocalAttendance({});
          }
        }
      } catch (e) {
        if (isMounted.current) console.error("Load attendance error:", e);
      }
    };
    loadAttendance();
  }, [classId, selectedDate, academicYear, term]);

  const markLocal = useCallback((studentId: string, status: "present" | "absent" | "late") => {
    if (!isOfficialClassTeacher) {
      showToast({ message: "Only assigned Class Teacher/Admin can mark attendance.", type: "error" });
      return;
    }
    setLocalAttendance(prev => {
      if (prev[studentId]?.status === status) return prev;
      return {
        ...prev,
        [studentId]: { ...prev[studentId], status, markedAt: new Date().toISOString() }
      };
    });
  }, [isOfficialClassTeacher, showToast]);

  const updateArrivalDetails = useCallback((studentId: string, arrivalMode: string, broughtBy: string) => {
    if (!isOfficialClassTeacher) {
      showToast({ message: "Only assigned Class Teacher/Admin can update arrival details.", type: "error" });
      return;
    }
    setLocalAttendance(prev => {
      const current = prev[studentId] || { status: "not_marked" };
      return {
        ...prev,
        [studentId]: {
          ...current,
          arrivalMode,
          broughtBy,
          markedAt: current.markedAt || new Date().toISOString()
        }
      };
    });
  }, [isOfficialClassTeacher, showToast]);

  const saveToFirestore = useCallback(async () => {
    if (!classId || !appUser || !academicYear || !term) {
      showToast({ message: "Unable to save: Missing academic configuration or user session. Please refresh.", type: "error" });
      return;
    }

    const now = new Date();
    // Using getHours() (local time) instead of getUTCHours() to better align with the user's wall clock.
    // This resolves issues where users in Ghana with slightly misconfigured timezones were seeing time errors.
    const currentHour = now.getHours();
    const userRole = (appUser.role || "").toLowerCase();
    const isAdminUser = ["admin", "superadmin", "super admin"].includes(userRole) || !!(appUser as any).adminRole;

    const isPlatinum = normalizeCategory(SCHOOL_CONFIG.category) === "platinum";
    const minHour = isPlatinum ? 14 : 6;
    const maxHour = isPlatinum ? 20 : 10;
    const openTimeLabel = isPlatinum ? "2:00 PM" : "6:00 AM";
    const closeTimeLabel = isPlatinum ? "8:00 PM" : "10:00 AM";

    if (!isAdminUser && (currentHour < minHour || currentHour >= maxHour)) {
      showToast({
        message: `Attendance marking is only allowed between ${openTimeLabel} and ${closeTimeLabel} Ghana Time. Current device time: ${moment().format('hh:mm A')}`,
        type: "error"
      });
      return;
    }

    if (!isOfficialClassTeacher) {
      showToast({ message: "Only assigned Class Teacher/Admin can save attendance.", type: "error" });
      return;
    }

    setSaving(true);
    try {
      const cleanYear = academicYear.replace(/\//g, "-");
      const cleanTerm = term.replace(/\s/g, "");
      const attendanceId = `${classId}_${cleanYear}_${cleanTerm}_${selectedDate}`;
      const batch = writeBatch(db);
      const ref = doc(db, "attendance", attendanceId);

      const staffName = `${appUser.profile?.firstName || ''} ${appUser.profile?.lastName || ''}`.trim() || "Staff";
      const updatedBy = `${staffName} (${appUser.role || 'Teacher'})`;

      // Copy localAttendance to avoid mutation issues during async batch commit if needed
      const attendanceToSave = { ...localAttendance };

      batch.set(ref, {
        classId,
        date: selectedDate,
        academicYear,
        term,
        markedBy: appUser.uid,
        updatedBy,
        lastUpdated: serverTimestamp(),
        students: attendanceToSave
      }, { merge: true });

      Object.keys(attendanceToSave).forEach(studentId => {
        const oldStatus = serverAttendance[studentId]?.status;
        const newStatus = attendanceToSave[studentId]?.status;

        if (oldStatus !== newStatus) {
          const studentSummaryRef = doc(db, "attendanceSummary", `${studentId}_${cleanYear}_${cleanTerm}`);
          const classSummaryRef = doc(db, "attendanceSummary", `${classId}_${cleanYear}_${cleanTerm}`);
          const updates: Record<string, any> = {};
          if (oldStatus) updates[oldStatus] = increment(-1);
          if (newStatus) updates[newStatus] = increment(1);

          if (Object.keys(updates).length > 0) {
            batch.set(studentSummaryRef, { studentId, classId, academicYear, term, ...updates, lastUpdated: serverTimestamp() }, { merge: true });
            batch.set(classSummaryRef, { classId, academicYear, term, ...updates, lastUpdated: serverTimestamp() }, { merge: true });
          }
        }
      });

      await batch.commit();

      if (isMounted.current) {
        const changedStudents = students.filter(s => {
          const newStatus = attendanceToSave[s.uid]?.status;
          const oldStatus = serverAttendance[s.uid]?.status;
          return newStatus && newStatus !== oldStatus;
        });

        for (const student of changedStudents) {
          const status = attendanceToSave[student.uid]?.status;
          const studentName = `${student.profile?.firstName || ''} ${student.profile?.lastName || ''}`.trim() || "Your ward";

          let title = "Attendance Update 📝";
          let body = "";

          if (status === "present") {
            title = "Attendance: In School 🏫";
            body = `${studentName} has arrived and was marked PRESENT in school today, ${moment(selectedDate).format("MMM Do")}.`;
          } else if (status === "absent") {
            title = "Attendance Alert: ABSENT ❌";
            body = `${studentName} was marked ABSENT today, ${moment(selectedDate).format("MMM Do")}. Please tap to provide a reason for the absence.`;
          } else if (status === "late") {
            title = "Attendance Alert: LATE ⏰";
            body = `${studentName} arrived LATE today, ${moment(selectedDate).format("MMM Do")}.`;
          } else {
            title = `Attendance Status: ${status.toUpperCase()}`;
            body = `${studentName}'s attendance status was updated to ${status} for ${moment(selectedDate).format("MMM Do")}.`;
          }

          // Send notification to BOTH the student and all associated parents.
          // This ensures that even if a student is currently logged in on a shared phone
          // without logging out, the attendance notification is still delivered to the device
          // via the student's active session, while also notifying the parent's account.
          const parentUids = Array.isArray(student.parentUids) ? student.parentUids : [];
          const recipients = Array.from(new Set([student.uid, ...parentUids]));

          for (const recipientId of recipients) {
            sendNotification({
              recipientId,
              senderId: appUser.uid,
              senderName: staffName,
              type: "attendance",
              title,
              body,
              data: { studentId: student.uid, date: selectedDate, status }
            });
          }
        }

        setServerAttendance(attendanceToSave);
        showToast({ message: "Attendance saved successfully", type: "success" });
      }
    } catch (e: any) {
      if (isMounted.current) {
        console.error("Save error:", e);
        showToast({ message: `Failed to save attendance: ${e.message || 'Please check your connection.'}`, type: "error" });
      }
    } finally {
      if (isMounted.current) {
        setSaving(false);
      }
    }
  }, [classId, appUser, academicYear, term, isOfficialClassTeacher, selectedDate, localAttendance, serverAttendance, students, showToast]);

  return {
    students,
    loading,
    saving,
    classId,
    setClassId,
    selectedDate,
    setSelectedDate,
    availableClasses,
    localAttendance,
    serverAttendance,
    hasUnsavedChanges,
    isOfficialClassTeacher,
    academicYear,
    term,
    markLocal,
    updateArrivalDetails,
    saveToFirestore,
    refresh: fetchStudents,
  };
};
