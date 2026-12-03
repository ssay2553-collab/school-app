import { useState, useEffect } from "react";
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  query,
  where,
  getDocs,
  onSnapshot,
  serverTimestamp,
  orderBy,
  limit,
} from "firebase/firestore";
import { db } from "../firebaseConfig";
import { PickupSession, PickupStudent } from "../types/pickup";

function generate6DigitCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export function usePickupManager() {
  const createPickupRequest = async (params: {
    schoolId: string;
    parentUid: string;
    parentName: string;
    parentPhone?: string;
    collectorName: string;
    students: PickupStudent[];
  }): Promise<PickupSession> => {
    const code = generate6DigitCode();
    const studentIds = params.students.map((s) => s.id);

    // Expiry: end of current day (23:59:59)
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const payload = {
      code,
      schoolId: params.schoolId || "school",
      parentUid: params.parentUid,
      parentName: params.parentName,
      parentPhone: params.parentPhone || "",
      collectorName: params.collectorName,
      studentIds,
      students: params.students,
      status: "ACTIVE" as const,
      createdAt: serverTimestamp(),
      expiresAt: endOfDay,
    };

    const docRef = await addDoc(collection(db, "school_pickups"), payload);

    return {
      id: docRef.id,
      ...payload,
    };
  };

  const verifyPickupCode = async (
    code: string,
    schoolId?: string
  ): Promise<PickupSession | null> => {
    const trimmedCode = code.trim();
    if (trimmedCode.length !== 6) return null;

    let q = query(
      collection(db, "school_pickups"),
      where("code", "==", trimmedCode),
      where("status", "==", "ACTIVE")
    );

    const snap = await getDocs(q);
    if (snap.empty) return null;

    const matchingDoc = snap.docs[0];
    const data = matchingDoc.data();

    return {
      id: matchingDoc.id,
      code: data.code,
      schoolId: data.schoolId,
      parentUid: data.parentUid,
      parentName: data.parentName,
      parentPhone: data.parentPhone,
      collectorName: data.collectorName,
      studentIds: data.studentIds || [],
      students: data.students || [],
      status: data.status,
      createdAt: data.createdAt,
      expiresAt: data.expiresAt,
      verifiedBy: data.verifiedBy,
    };
  };

  const confirmRelease = async (
    pickupId: string,
    verifierUid: string,
    verifierName: string,
    verifierRole: string
  ): Promise<void> => {
    const docRef = doc(db, "school_pickups", pickupId);
    await updateDoc(docRef, {
      status: "COMPLETED",
      verifiedBy: {
        uid: verifierUid,
        name: verifierName,
        role: verifierRole,
        verifiedAt: serverTimestamp(),
      },
    });
  };

  const cancelPickupRequest = async (pickupId: string): Promise<void> => {
    const docRef = doc(db, "school_pickups", pickupId);
    await updateDoc(docRef, {
      status: "CANCELLED",
    });
  };

  return {
    createPickupRequest,
    verifyPickupCode,
    confirmRelease,
    cancelPickupRequest,
  };
}

export function useActiveParentPickups(parentUid?: string) {
  const [activePickups, setActivePickups] = useState<PickupSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!parentUid) {
      setActivePickups([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, "school_pickups"),
      where("parentUid", "==", parentUid),
      where("status", "==", "ACTIVE")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: PickupSession[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            code: d.code,
            schoolId: d.schoolId,
            parentUid: d.parentUid,
            parentName: d.parentName,
            parentPhone: d.parentPhone,
            collectorName: d.collectorName,
            studentIds: d.studentIds || [],
            students: d.students || [],
            status: d.status,
            createdAt: d.createdAt,
            expiresAt: d.expiresAt,
            verifiedBy: d.verifiedBy,
          };
        });
        setActivePickups(list);
        setLoading(false);
      },
      (error) => {
        console.error("[useActiveParentPickups] Error:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [parentUid]);

  return { activePickups, loading };
}

export function useTodaySchoolPickups(schoolId?: string) {
  const [pickups, setPickups] = useState<PickupSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, "school_pickups"),
      orderBy("createdAt", "desc"),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: PickupSession[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            code: d.code,
            schoolId: d.schoolId,
            parentUid: d.parentUid,
            parentName: d.parentName,
            parentPhone: d.parentPhone,
            collectorName: d.collectorName,
            studentIds: d.studentIds || [],
            students: d.students || [],
            status: d.status,
            createdAt: d.createdAt,
            expiresAt: d.expiresAt,
            verifiedBy: d.verifiedBy,
          };
        });
        setPickups(list);
        setLoading(false);
      },
      (error) => {
        console.error("[useTodaySchoolPickups] Error:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [schoolId]);

  return { pickups, loading };
}
