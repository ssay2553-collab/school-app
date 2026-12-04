import { useState, useEffect } from "react";
import { doc, onSnapshot, setDoc, serverTimestamp, collection, query, where, getDocs } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { SchoolClosureConfig } from "../types/pickup";
import { sendNotification } from "../src/services/notificationService";

import { SCHOOL_CONFIG } from "../constants/Config";
import { normalizeCategory } from "../constants/tierPermissions";

export function useSchoolClosure() {
  const [config, setConfig] = useState<SchoolClosureConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSchoolClosed, setIsSchoolClosed] = useState(false);

  const isPlatinum = normalizeCategory(SCHOOL_CONFIG.category) === "platinum";
  const defaultOpenTime = isPlatinum ? "14:00" : "06:00";
  const defaultClosedTime = isPlatinum ? "20:00" : "";

  useEffect(() => {
    const docRef = doc(db, "school_settings", "closure_config");
    const unsubscribe = onSnapshot(
      docRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data() as SchoolClosureConfig;
          setConfig({
            schoolOpenTime: data.schoolOpenTime || defaultOpenTime,
            schoolClosedTime: data.schoolClosedTime || defaultClosedTime,
            isClosed: data.isClosed || false,
            closureNote: data.closureNote || "",
            updatedAt: data.updatedAt,
            updatedBy: data.updatedBy,
          });
          checkIfClosed(data);
        } else {
          const defaultConfig: SchoolClosureConfig = {
            schoolOpenTime: defaultOpenTime,
            schoolClosedTime: defaultClosedTime,
            isClosed: false,
          };
          setConfig(defaultConfig);
          checkIfClosed(defaultConfig);
        }
        setLoading(false);
      },
      (error) => {
        console.error("[useSchoolClosure] Error listening to closure_config:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const checkIfClosed = (closureData: SchoolClosureConfig) => {
    if (closureData.isClosed) {
      setIsSchoolClosed(true);
      return;
    }

    const closedTime = closureData.schoolClosedTime?.trim();
    if (!closedTime) {
      // Closing time has not been set by school admin yet
      setIsSchoolClosed(false);
      return;
    }

    const openTime = closureData.schoolOpenTime || "06:00";

    const now = new Date();
    const currentHH = now.getHours().toString().padStart(2, "0");
    const currentMM = now.getMinutes().toString().padStart(2, "0");
    const currentTimeStr = `${currentHH}:${currentMM}`;

    if (currentTimeStr < openTime || currentTimeStr >= closedTime) {
      setIsSchoolClosed(true);
    } else {
      setIsSchoolClosed(false);
    }
  };

  const updateClosureConfig = async (
    updates: Partial<SchoolClosureConfig>,
    updatedByUid?: string
  ) => {
    const docRef = doc(db, "school_settings", "closure_config");
    const payload = {
      ...updates,
      updatedAt: serverTimestamp(),
      updatedBy: updatedByUid || "admin",
    };
    await setDoc(docRef, payload, { merge: true });
  };

  const broadcastClosureNotification = async (
    schoolId: string,
    senderUid: string,
    senderName: string
  ) => {
    try {
      let q = query(
        collection(db, "users"),
        where("role", "==", "parent")
      );
      if (schoolId) {
        q = query(q, where("schoolId", "==", schoolId));
      }
      const parentsSnap = await getDocs(q);

      const notificationPromises = parentsSnap.docs.map((pDoc) => {
        const pUid = pDoc.id;
        return sendNotification({
          recipientId: pUid,
          senderId: senderUid,
          senderName: senderName || "School Administration",
          type: "news",
          title: "🏫 School is Closed",
          body: "School closed time reached. Please generate your child pickup 6-digit code in the Parent Dashboard.",
          data: { screen: "pickup-request" },
        });
      });

      await Promise.all(notificationPromises);
    } catch (err) {
      console.error("[useSchoolClosure] Error broadcasting closure notification:", err);
    }
  };

  return {
    config,
    isSchoolClosed,
    loading,
    updateClosureConfig,
    broadcastClosureNotification,
  };
}
