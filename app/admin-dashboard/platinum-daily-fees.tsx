import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  onSnapshot,
} from "firebase/firestore";
import moment from "moment";
import React, { useCallback, useEffect, useMemo, useState, useRef } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import SVGIcon from "../../components/SVGIcon";
import { SCHOOL_CONFIG } from "../../constants/Config";
import { COLORS, SHADOWS } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { db } from "../../firebaseConfig";
import { useAcademicConfig } from "../../hooks/useAcademicConfig";
import { isAdminUser } from "../../utils/authUnify";
import { normalizeCategory } from "../../constants/tierPermissions";

type BillItem = {
  id: string;
  name: string;
  amount: number;
};

type StudentDailyRecord = {
  studentUid: string;
  status: "paid" | "not_paid" | "absent" | "exempted";
  amountPaid: number;
  arrearsAdded: number;
  customBill?: number;
  isExempted?: boolean;
};

export default function PlatinumDailyFeesScreen() {
  const router = useRouter();
  const { appUser } = useAuth();
  const acadConfig = useAcademicConfig();

  const primary = SCHOOL_CONFIG.primaryColor || COLORS.primary || "#2e86de";
  const secondary = SCHOOL_CONFIG.secondaryColor || primary;

  const isPlatinum = normalizeCategory(acadConfig.category) === "platinum";
  const isAdmin = isAdminUser(appUser);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDate, setSelectedDate] = useState(moment().format("YYYY-MM-DD"));
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>("all");
  const [students, setStudents] = useState<any[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, any>>({});

  // Bill configuration state
  const [billItems, setBillItems] = useState<BillItem[]>([
    { id: "1", name: "Daily Fee / Lunch", amount: 10.00 }
  ]);
  const [showBillConfigModal, setShowBillConfigModal] = useState(false);
  const [newBillItemName, setNewBillItemName] = useState("");
  const [newBillItemAmount, setNewBillItemAmount] = useState("");

  // Student records map: studentUid -> StudentDailyRecord
  const [recordsMap, setRecordsMap] = useState<Record<string, StudentDailyRecord>>({});
  const [unsyncedChanges, setUnsyncedChanges] = useState(false);

  // Modals state
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [selectedStudentForPayment, setSelectedStudentForPayment] = useState<any>(null);
  const [paymentAmountInput, setPaymentAmountInput] = useState("");

  const [imageModalVisible, setImageModalVisible] = useState(false);
  const [selectedStudentForImage, setSelectedStudentForImage] = useState<any>(null);
  const [customBillInput, setCustomBillInput] = useState("");

  // 1. Load classes, default bill, and students
  const loadInitialData = useCallback(async () => {
    if (!isPlatinum || !isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      // Load classes
      const classesSnap = await getDocs(collection(db, "classes"));
      const classList = classesSnap.docs.map((d) => ({
        id: d.id,
        name: (d.data() as any).name || d.id,
      }));
      setClasses(classList);

      // Load bill configuration for selectedDate
      const billDocRef = doc(db, "school_settings", `platinum_bill_${selectedDate}`);
      const billSnap = await getDoc(billDocRef);
      if (billSnap.exists()) {
        const data = billSnap.data() as any;
        if (data.items && Array.isArray(data.items)) {
          setBillItems(data.items);
        } else {
          setBillItems([]);
        }
      } else {
        // Fallback to general default bill only if no specific date bill exists
        const defaultBillRef = doc(db, "school_settings", "platinum_default_bill");
        const defaultSnap = await getDoc(defaultBillRef);
        if (defaultSnap.exists()) {
          const data = defaultSnap.data() as any;
          if (data.items && Array.isArray(data.items)) {
            setBillItems(data.items);
          } else {
            setBillItems([]);
          }
        } else {
          setBillItems([]);
        }
      }

      // Load students
      let studentQ = query(
        collection(db, "users"),
        where("role", "==", "student"),
        where("status", "in", ["active", "pending_activation"])
      );
      const studentSnap = await getDocs(studentQ);
      const studentList = studentSnap.docs.map((d) => ({
        uid: d.id,
        ...d.data(),
      }));
      setStudents(studentList);

      // Load attendance for selectedDate
      const attSnap = await getDocs(query(collection(db, "attendance"), where("date", "==", selectedDate)));
      const attMap: Record<string, any> = {};
      attSnap.docs.forEach((d) => {
        const data = d.data() as any;
        if (data.students) {
          Object.assign(attMap, data.students);
        }
        if (data.studentUid) {
          attMap[data.studentUid] = data;
        }
      });
      setAttendanceMap(attMap);

      // Load daily fee records for selectedDate from AsyncStorage & Firestore
      const cacheKey = `platinum_records_${selectedDate}`;
      const cachedRecords = await AsyncStorage.getItem(cacheKey);
      let localRecs = cachedRecords ? JSON.parse(cachedRecords) : {};

      const recSnap = await getDocs(query(collection(db, "platinum_daily_records"), where("date", "==", selectedDate)));
      const remoteRecs: Record<string, StudentDailyRecord> = {};
      recSnap.docs.forEach((d) => {
        const data = d.data() as any;
        if (data.studentUid) {
          remoteRecs[data.studentUid] = data;
        }
      });

      const merged = { ...localRecs, ...remoteRecs };
      setRecordsMap(merged);
      if (Object.keys(merged).length > 0) {
        await AsyncStorage.setItem(cacheKey, JSON.stringify(merged));
      }
    } catch (e) {
      console.error("Error loading platinum daily fees data:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDate, isPlatinum, isAdmin]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const totalDefaultBill = useMemo(() => {
    return billItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }, [billItems]);

  const filteredStudents = useMemo(() => {
    if (selectedClassId === "all") return students;
    return students.filter((s) => s.classId === selectedClassId);
  }, [students, selectedClassId]);

  // Compute Total Billed, Total Collected, Total Balance, and Counts
  const { totalBilled, totalCollected, totalBalance, paidCount, unpaidCount, absentCount, exemptCount } = useMemo(() => {
    let billed = 0;
    let collected = 0;
    let paid = 0;
    let unpaid = 0;
    let absent = 0;
    let exempt = 0;

    filteredStudents.forEach((student) => {
      const att = attendanceMap[student.uid];
      const isAbsent = att?.status === "absent" || att?.present === false;
      const rec = recordsMap[student.uid] || { status: "not_paid", amountPaid: 0, arrearsAdded: 0 };

      if (isAbsent) {
        absent++;
        return;
      }
      if (rec.isExempted) {
        exempt++;
        return;
      }

      const studentBill = rec.customBill ?? totalDefaultBill;
      billed += studentBill;

      if (rec.status === "paid") {
        paid++;
        collected += (Number(rec.amountPaid) || studentBill);
      } else {
        unpaid++;
        if (rec.amountPaid && rec.amountPaid > 0) {
          collected += Number(rec.amountPaid);
        }
      }
    });

    const balance = Math.max(0, billed - collected);
    return {
      totalBilled: billed,
      totalCollected: collected,
      totalBalance: balance,
      paidCount: paid,
      unpaidCount: unpaid,
      absentCount: absent,
      exemptCount: exempt,
    };
  }, [filteredStudents, attendanceMap, recordsMap, totalDefaultBill]);

  // Save bill items configuration
  const handleSaveBillConfig = async () => {
    try {
      let currentItems = [...billItems];
      if (newBillItemName.trim() && newBillItemAmount) {
        const newItem: BillItem = {
          id: Date.now().toString(),
          name: newBillItemName.trim(),
          amount: Number(newBillItemAmount) || 0,
        };
        currentItems.push(newItem);
        setBillItems(currentItems);
        setNewBillItemName("");
        setNewBillItemAmount("");
      }

      if (currentItems.length === 0) {
        Alert.alert("Error", "Please add at least one bill item.");
        return;
      }

      const billData = { items: currentItems, updatedAt: new Date().toISOString() };
      await setDoc(doc(db, "school_settings", `platinum_bill_${selectedDate}`), billData);
      await setDoc(doc(db, "school_settings", "platinum_default_bill"), billData);
      setShowBillConfigModal(false);
      Alert.alert("Success", "Daily bill configuration saved successfully.");
    } catch (e) {
      console.error("Error saving bill config:", e);
      Alert.alert("Error", "Failed to save bill configuration.");
    }
  };

  const addBillItem = () => {
    if (!newBillItemName.trim() || !newBillItemAmount) return;
    const newItem: BillItem = {
      id: Date.now().toString(),
      name: newBillItemName.trim(),
      amount: Number(newBillItemAmount) || 0,
    };
    setBillItems([...billItems, newItem]);
    setNewBillItemName("");
    setNewBillItemAmount("");
  };

  const removeBillItem = (id: string) => {
    setBillItems(billItems.filter((i) => i.id !== id));
  };

  // Mark student as Paid
  const handleMarkPaid = async (student: any) => {
    const studentBill = recordsMap[student.uid]?.customBill ?? totalDefaultBill;
    const newRecord: StudentDailyRecord = {
      studentUid: student.uid,
      status: "paid",
      amountPaid: studentBill,
      arrearsAdded: 0,
      customBill: recordsMap[student.uid]?.customBill,
      isExempted: recordsMap[student.uid]?.isExempted,
    };

    const updated = { ...recordsMap, [student.uid]: newRecord };
    setRecordsMap(updated);
    setUnsyncedChanges(true);
    await AsyncStorage.setItem(`platinum_records_${selectedDate}`, JSON.stringify(updated));
  };

  // Mark student as Not Paid (Arrears added to next day fees)
  const handleMarkNotPaid = async (student: any) => {
    const studentBill = recordsMap[student.uid]?.customBill ?? totalDefaultBill;
    const newRecord: StudentDailyRecord = {
      studentUid: student.uid,
      status: "not_paid",
      amountPaid: 0,
      arrearsAdded: studentBill,
      customBill: recordsMap[student.uid]?.customBill,
      isExempted: recordsMap[student.uid]?.isExempted,
    };

    const updated = { ...recordsMap, [student.uid]: newRecord };
    setRecordsMap(updated);
    setUnsyncedChanges(true);
    await AsyncStorage.setItem(`platinum_records_${selectedDate}`, JSON.stringify(updated));
  };

  // Sync offline/local records to Firestore
  const handleSyncToFirestore = async () => {
    try {
      setLoading(true);
      const batchPromises = Object.values(recordsMap).map(async (record) => {
        const docId = `${selectedDate}_${record.studentUid}`;
        await setDoc(doc(db, "platinum_daily_records", docId), {
          ...record,
          date: selectedDate,
          academicYear: acadConfig.academicYear || "",
          term: acadConfig.currentTerm || "",
          updatedAt: new Date().toISOString(),
        }, { merge: true });
      });

      await Promise.all(batchPromises);
      setUnsyncedChanges(false);
      Alert.alert("Success", "All daily fee records successfully pushed to Firestore.");
    } catch (e) {
      console.error("Error syncing to firestore:", e);
      Alert.alert("Error", "Failed to push records to Firestore. Saved offline.");
    } finally {
      setLoading(false);
    }
  };

  // Long press student name -> Payment Modal (Advance / Owed Arrears)
  const handleLongPressName = (student: any) => {
    setSelectedStudentForPayment(student);
    const currentRec = recordsMap[student.uid];
    const defaultBill = currentRec?.customBill ?? totalDefaultBill;
    setPaymentAmountInput(defaultBill.toString());
    setPaymentModalVisible(true);
  };

  const handleConfirmPaymentModal = async () => {
    if (!selectedStudentForPayment) return;
    const amt = Number(paymentAmountInput) || 0;
    const studentUid = selectedStudentForPayment.uid;
    const studentBill = recordsMap[studentUid]?.customBill ?? totalDefaultBill;

    const newRecord: StudentDailyRecord = {
      studentUid,
      status: "paid",
      amountPaid: amt,
      arrearsAdded: amt < studentBill ? studentBill - amt : 0,
      customBill: recordsMap[studentUid]?.customBill,
      isExempted: recordsMap[studentUid]?.isExempted,
    };

    const updated = { ...recordsMap, [studentUid]: newRecord };
    setRecordsMap(updated);
    setUnsyncedChanges(true);
    await AsyncStorage.setItem(`platinum_records_${selectedDate}`, JSON.stringify(updated));

    setPaymentModalVisible(false);
    setSelectedStudentForPayment(null);
    Alert.alert("Payment Recorded", `Successfully issued payment of ₵${amt.toFixed(2)} for ${selectedStudentForPayment.fullName || "Student"}.`);
  };

  // Long press student profile image -> Exemption & Custom Bill Modal
  const handleLongPressImage = (student: any) => {
    setSelectedStudentForImage(student);
    const currentRec = recordsMap[student.uid];
    setCustomBillInput(currentRec?.customBill ? currentRec.customBill.toString() : totalDefaultBill.toString());
    setImageModalVisible(true);
  };

  const handleSaveStudentCustomBill = async () => {
    if (!selectedStudentForImage) return;
    const customAmt = Number(customBillInput) || totalDefaultBill;
    const studentUid = selectedStudentForImage.uid;

    const currentRec = recordsMap[studentUid] || { studentUid, status: "not_paid", amountPaid: 0, arrearsAdded: 0 };
    const newRecord: StudentDailyRecord = {
      ...currentRec,
      customBill: customAmt,
    };

    const updated = { ...recordsMap, [studentUid]: newRecord };
    setRecordsMap(updated);
    setUnsyncedChanges(true);
    await AsyncStorage.setItem(`platinum_records_${selectedDate}`, JSON.stringify(updated));
    setImageModalVisible(false);
    Alert.alert("Success", `Custom bill of ₵${customAmt.toFixed(2)} set for ${selectedStudentForImage.fullName}.`);
  };

  const handleToggleStudentExemption = async (student: any) => {
    const studentUid = student.uid;
    const currentRec = recordsMap[studentUid] || { studentUid, status: "not_paid", amountPaid: 0, arrearsAdded: 0 };
    const isExempted = !currentRec.isExempted;

    const newRecord: StudentDailyRecord = {
      ...currentRec,
      isExempted,
      status: isExempted ? "exempted" : "not_paid",
      amountPaid: isExempted ? 0 : currentRec.amountPaid,
      arrearsAdded: isExempted ? 0 : currentRec.arrearsAdded,
    };

    const updated = { ...recordsMap, [studentUid]: newRecord };
    setRecordsMap(updated);
    setUnsyncedChanges(true);
    await AsyncStorage.setItem(`platinum_records_${selectedDate}`, JSON.stringify(updated));
    setImageModalVisible(false);
    Alert.alert("Status Updated", `${student.fullName} is now ${isExempted ? "Exempted" : "Active"} from fees.`);
  };

  // Access check guard
  if (!isPlatinum || !isAdmin) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <View style={styles.restrictionCard}>
          <SVGIcon name="lock-closed" size={48} color="#EF4444" />
          <Text style={styles.restrictionTitle}>Access Restricted</Text>
          <Text style={styles.restrictionText}>
            This Platinum Daily Fee Collection screen is exclusively visible to Administrators of Platinum tier schools.
          </Text>
          <TouchableOpacity style={styles.backButton} onPress={() => router.replace("/admin-dashboard")}>
            <Text style={styles.backButtonText}>Return to Dashboard</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (loading && students.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={primary} />
        <Text style={{ marginTop: 12, color: "#64748B", fontWeight: "600" }}>Loading Platinum Daily Fees...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <LinearGradient colors={[primary, secondary]} style={styles.header}>
        <View style={styles.headerTopRow}>
          <TouchableOpacity onPress={() => router.replace("/admin-dashboard")} style={styles.iconBtn}>
            <SVGIcon name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.headerTitle}>Platinum Daily Fees</Text>
            <Text style={styles.headerSubtitle}>Daily Fee Collection & Attendance Sync</Text>
          </View>
          <TouchableOpacity onPress={() => setShowBillConfigModal(true)} style={styles.configBtn}>
            <SVGIcon name="settings" size={18} color="#fff" />
            <Text style={styles.configBtnText}>Set Bill</Text>
          </TouchableOpacity>
        </View>

        {/* Date & Sync Bar */}
        <View style={styles.dateSyncRow}>
          <View style={styles.datePickerWrap}>
            <SVGIcon name="calendar" size={16} color="#fff" />
            <TextInput
              style={styles.dateInput}
              value={selectedDate}
              onChangeText={setSelectedDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="rgba(255,255,255,0.7)"
            />
          </View>
          {unsyncedChanges && (
            <TouchableOpacity onPress={handleSyncToFirestore} style={styles.syncBtn}>
              <SVGIcon name="cloud-upload" size={16} color="#fff" />
              <Text style={styles.syncBtnText}>Sync to Cloud</Text>
            </TouchableOpacity>
          )}
        </View>
      </LinearGradient>

      {/* Class Filter Tabs */}
      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          <TouchableOpacity
            style={[styles.classTab, selectedClassId === "all" && styles.activeClassTab]}
            onPress={() => setSelectedClassId("all")}
          >
            <Text style={[styles.classTabText, selectedClassId === "all" && styles.activeClassTabText]}>All Classes</Text>
          </TouchableOpacity>
          {classes.map((cls) => (
            <TouchableOpacity
              key={cls.id}
              style={[styles.classTab, selectedClassId === cls.id && styles.activeClassTab]}
              onPress={() => setSelectedClassId(cls.id)}
            >
              <Text style={[styles.classTabText, selectedClassId === cls.id && styles.activeClassTabText]}>{cls.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Main Student List */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadInitialData} />}
      >
        {/* Financial Summary Dashboard */}
        <View style={styles.summaryDashboardCard}>
          <View style={styles.summaryDashboardHeader}>
            <View>
              <Text style={styles.summaryDashboardTitle}>Financial Summary</Text>
              <Text style={styles.summaryDashboardSub}>
                {selectedClassId === "all" ? "All Classes" : classes.find(c => c.id === selectedClassId)?.name || "Selected Class"} • {selectedDate}
              </Text>
            </View>
            <View style={styles.collectionRateBadge}>
              <Text style={styles.collectionRateText}>
                {filteredStudents.length > 0 ? Math.round((paidCount / Math.max(1, filteredStudents.length - absentCount - exemptCount)) * 100) : 0}% Paid
              </Text>
            </View>
          </View>

          <View style={styles.statsGrid}>
            <View style={[styles.statItemCard, { backgroundColor: "#EFF6FF", borderColor: "#BFDBFE" }]}>
              <View style={[styles.statIconWrap, { backgroundColor: "#DBEAFE" }]}>
                <SVGIcon name="receipt" size={18} color="#1D4ED8" />
              </View>
              <Text style={styles.statItemLabel}>Total Billed</Text>
              <Text style={[styles.statItemValue, { color: "#1E3A8A" }]}>₵{totalBilled.toFixed(2)}</Text>
            </View>

            <View style={[styles.statItemCard, { backgroundColor: "#ECFDF5", borderColor: "#A7F3D0" }]}>
              <View style={[styles.statIconWrap, { backgroundColor: "#D1FAE5" }]}>
                <SVGIcon name="cash" size={18} color="#047857" />
              </View>
              <Text style={styles.statItemLabel}>Total Collected</Text>
              <Text style={[styles.statItemValue, { color: "#065F46" }]}>₵{totalCollected.toFixed(2)}</Text>
            </View>

            <View style={[styles.statItemCard, { backgroundColor: "#FEF3C7", borderColor: "#FDE68A" }]}>
              <View style={[styles.statIconWrap, { backgroundColor: "#FEE68A" }]}>
                <SVGIcon name="wallet" size={18} color="#B45309" />
              </View>
              <Text style={styles.statItemLabel}>Balance to Collect</Text>
              <Text style={[styles.statItemValue, { color: "#92400E" }]}>₵{totalBalance.toFixed(2)}</Text>
            </View>
          </View>

          <View style={styles.statsCountRow}>
            <View style={styles.countBadgeItem}>
              <View style={[styles.dotIndicator, { backgroundColor: "#059669" }]} />
              <Text style={styles.countBadgeText}>Paid: {paidCount}</Text>
            </View>
            <View style={styles.countBadgeItem}>
              <View style={[styles.dotIndicator, { backgroundColor: "#DC2626" }]} />
              <Text style={styles.countBadgeText}>Unpaid: {unpaidCount}</Text>
            </View>
            <View style={styles.countBadgeItem}>
              <View style={[styles.dotIndicator, { backgroundColor: "#64748B" }]} />
              <Text style={styles.countBadgeText}>Absent: {absentCount}</Text>
            </View>
            <View style={styles.countBadgeItem}>
              <View style={[styles.dotIndicator, { backgroundColor: "#D97706" }]} />
              <Text style={styles.countBadgeText}>Exempt: {exemptCount}</Text>
            </View>
          </View>
        </View>

        <View style={styles.billSummaryCard}>
          <Text style={styles.billSummaryTitle}>Today's Standard Bill: ₵{totalDefaultBill.toFixed(2)}</Text>
          <Text style={styles.billSummarySub}>
            {billItems.length} item(s) configured. Long press a student's name for payment or profile image for exemption/custom bill.
          </Text>
        </View>

        {filteredStudents.length === 0 ? (
          <View style={styles.emptyContainer}>
            <SVGIcon name="people-outline" size={48} color="#94A3B8" />
            <Text style={styles.emptyText}>No students found in this class.</Text>
          </View>
        ) : (
          filteredStudents.map((student) => {
            const att = attendanceMap[student.uid];
            const isAbsent = att?.status === "absent" || att?.present === false;
            const rec = recordsMap[student.uid] || { status: "not_paid", amountPaid: 0, arrearsAdded: 0 };
            const studentBill = rec.customBill ?? totalDefaultBill;

            const studentName =
              student.fullName ||
              student.displayName ||
              student.name ||
              student.profile?.fullName ||
              `${student.profile?.firstName || student.firstName || ""} ${student.profile?.lastName || student.lastName || ""}`.trim() ||
              "Student";

            const rawClass = student.className || student.classId || student.profile?.className || student.profile?.classId || "";
            const className = classes.find((c) => c.id === rawClass || c.name === rawClass)?.name || rawClass || "N/A";
            const studentId = student.studentIdNumber || student.studentId || student.admissionNumber || student.indexNumber || student.admissionNo || student.profile?.studentIdNumber || student.id || "N/A";

            return (
              <View key={student.uid} style={[styles.studentCard, isAbsent && styles.absentCard]}>
                {/* Long press profile image for exemption or custom bill */}
                <TouchableOpacity
                  activeOpacity={0.8}
                  onLongPress={() => handleLongPressImage(student)}
                  style={styles.avatarContainer}
                >
                  {student.photoUrl || student.profileImage || student.profile?.profileImage ? (
                    <Image source={{ uri: student.photoUrl || student.profileImage || student.profile?.profileImage }} style={styles.avatar} />
                  ) : (
                    <View style={[styles.avatar, styles.fallbackAvatar]}>
                      <Text style={styles.avatarText}>{studentName.charAt(0)}</Text>
                    </View>
                  )}
                  {rec.isExempted && (
                    <View style={styles.exemptBadge}>
                      <Text style={styles.exemptBadgeText}>EXEMPT</Text>
                    </View>
                  )}
                </TouchableOpacity>

                {/* Long press name for payment modal */}
                <TouchableOpacity
                  style={{ flex: 1, marginLeft: 12 }}
                  activeOpacity={0.9}
                  onLongPress={() => handleLongPressName(student)}
                >
                  <Text style={styles.studentName} numberOfLines={1}>{studentName}</Text>
                  <Text style={styles.studentSub}>
                    ID: {studentId} • Class: {className}
                  </Text>
                  <View style={styles.statusRow}>
                    {isAbsent ? (
                      <Text style={styles.absentBadgeText}>ABSENT (EXEMPTED FROM BILL)</Text>
                    ) : rec.isExempted ? (
                      <Text style={styles.exemptedText}>Exempted from fee</Text>
                    ) : (
                      <>
                        <Text style={styles.billText}>Bill: ₵{studentBill.toFixed(2)}</Text>
                        <Text
                          style={[
                            styles.statusBadge,
                            rec.status === "paid" ? styles.paidStatus : styles.unpaidStatus,
                          ]}
                        >
                          {rec.status === "paid" ? "PAID" : "UNPAID (ARREARS)"}
                        </Text>
                      </>
                    )}
                  </View>
                </TouchableOpacity>

                {/* Paid / Not Paid Actions */}
                {!isAbsent && !rec.isExempted && (
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={[styles.actionButton, rec.status === "paid" ? styles.paidBtnActive : styles.paidBtnInactive]}
                      onPress={() => handleMarkPaid(student)}
                    >
                      <Text style={[styles.actionBtnText, rec.status === "paid" && { color: "#fff" }]}>Paid</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionButton, rec.status === "not_paid" ? styles.unpaidBtnActive : styles.unpaidBtnInactive]}
                      onPress={() => handleMarkNotPaid(student)}
                    >
                      <Text style={[styles.actionBtnText, rec.status === "not_paid" && { color: "#fff" }]}>Not Paid</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* 1. Set Bill Configuration Modal */}
      <Modal visible={showBillConfigModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Configure Daily Bill Items</Text>
            <Text style={styles.modalSub}>Set multiple items comprising today's standard student bill.</Text>

            {billItems.map((item) => (
              <View key={item.id} style={styles.billItemRow}>
                <Text style={{ flex: 1, fontSize: 14, fontWeight: "700", color: "#1E293B" }}>{item.name}</Text>
                <Text style={{ fontSize: 14, fontWeight: "800", color: "#059669", marginRight: 12 }}>₵{item.amount.toFixed(2)}</Text>
                <TouchableOpacity onPress={() => removeBillItem(item.id)}>
                  <SVGIcon name="trash" size={18} color="#EF4444" />
                </TouchableOpacity>
              </View>
            ))}

            <View style={styles.addItemForm}>
              <View style={{ flexDirection: "row", gap: 8, width: "100%" }}>
                <TextInput
                  style={[styles.input, { flex: 2 }]}
                  placeholder="Item Name (e.g. Lunch)"
                  placeholderTextColor="#94A3B8"
                  value={newBillItemName}
                  onChangeText={setNewBillItemName}
                />
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Amount"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  value={newBillItemAmount}
                  onChangeText={setNewBillItemAmount}
                />
              </View>
              <TouchableOpacity style={styles.addItemFullBtn} onPress={addBillItem}>
                <SVGIcon name="add-circle" size={18} color="#fff" />
                <Text style={styles.addItemFullBtnText}>Add Bill Item</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowBillConfigModal(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveBillConfig}>
                <Text style={styles.saveBtnText}>Save Bill (Total: ₵{totalDefaultBill.toFixed(2)})</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 2. Long Press Name -> Payment Modal (Advance / Owed Arrears) */}
      <Modal visible={paymentModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Issue Payment / Advance</Text>
            <Text style={styles.modalSub}>
              Student: {selectedStudentForPayment?.fullName} (Standard Bill: ₵{totalDefaultBill.toFixed(2)})
            </Text>

            <Text style={styles.inputLabel}>Payment Amount (₵)</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter amount higher than bill for advance / arrears"
              placeholderTextColor="#94A3B8"
              keyboardType="numeric"
              value={paymentAmountInput}
              onChangeText={setPaymentAmountInput}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setPaymentModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleConfirmPaymentModal}>
                <Text style={styles.saveBtnText}>Confirm Payment</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 3. Long Press Image -> Exemption / Custom Bill Modal */}
      <Modal visible={imageModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Student Exemption & Custom Bill</Text>
            <Text style={styles.modalSub}>Student: {selectedStudentForImage?.fullName}</Text>

            <TouchableOpacity
              style={[
                styles.exemptionToggleBtn,
                recordsMap[selectedStudentForImage?.uid]?.isExempted ? styles.exemptActive : styles.exemptInactive,
              ]}
              onPress={() => handleToggleStudentExemption(selectedStudentForImage)}
            >
              <Text style={[styles.exemptionToggleText, recordsMap[selectedStudentForImage?.uid]?.isExempted && { color: "#fff" }]}>
                {recordsMap[selectedStudentForImage?.uid]?.isExempted ? "✅ Student Exempted from Fees" : "❌ Click to Exempt Student"}
              </Text>
            </TouchableOpacity>

            <Text style={[styles.inputLabel, { marginTop: 16 }]}>Set Custom Bill Amount (₵)</Text>
            <TextInput
              style={styles.input}
              placeholder="Custom bill amount"
              placeholderTextColor="#94A3B8"
              keyboardType="numeric"
              value={customBillInput}
              onChangeText={setCustomBillInput}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setImageModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveStudentCustomBill}>
                <Text style={styles.saveBtnText}>Save Custom Bill</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  centerContainer: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: "#F8FAFC" },
  restrictionCard: { backgroundColor: "#fff", padding: 24, borderRadius: 20, alignItems: "center", maxWidth: 400, ...SHADOWS.medium },
  restrictionTitle: { fontSize: 20, fontWeight: "900", color: "#1E293B", marginTop: 16, marginBottom: 8 },
  restrictionText: { fontSize: 13, color: "#64748B", textAlign: "center", lineHeight: 20, marginBottom: 20 },
  backButton: { backgroundColor: "#2563EB", paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
  backButtonText: { color: "#fff", fontWeight: "800", fontSize: 13 },

  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  headerTopRow: { flexDirection: "row", alignItems: "center" },
  iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.2)", justifyContent: "center", alignItems: "center" },
  headerTitle: { fontSize: 18, fontWeight: "900", color: "#fff" },
  headerSubtitle: { fontSize: 11, fontWeight: "600", color: "rgba(255,255,255,0.8)" },
  configBtn: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.2)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, gap: 4 },
  configBtnText: { color: "#fff", fontSize: 12, fontWeight: "800" },

  dateSyncRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 },
  datePickerWrap: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.2)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, gap: 8 },
  dateInput: { color: "#fff", fontWeight: "700", fontSize: 13, width: 100 },
  syncBtn: { flexDirection: "row", alignItems: "center", backgroundColor: "#059669", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, gap: 6 },
  syncBtnText: { color: "#fff", fontSize: 12, fontWeight: "800" },

  filterContainer: { paddingVertical: 12, backgroundColor: "#fff", borderBottomWidth: 1, borderColor: "#E2E8F0" },
  classTab: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: "#F1F5F9", marginRight: 8 },
  activeClassTab: { backgroundColor: "#2563EB" },
  classTabText: { fontSize: 13, fontWeight: "700", color: "#64748B" },
  activeClassTabText: { color: "#fff" },

  scrollContent: { padding: 16, paddingBottom: 80 },

  summaryDashboardCard: { backgroundColor: "#fff", padding: 16, borderRadius: 16, marginBottom: 16, ...SHADOWS.medium },
  summaryDashboardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  summaryDashboardTitle: { fontSize: 16, fontWeight: "900", color: "#1E293B" },
  summaryDashboardSub: { fontSize: 11, color: "#64748B", marginTop: 2 },
  collectionRateBadge: { backgroundColor: "#EFF6FF", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: "#BFDBFE" },
  collectionRateText: { fontSize: 11, fontWeight: "900", color: "#1D4ED8" },
  statsGrid: { flexDirection: "row", gap: 8, marginBottom: 12 },
  statItemCard: { flex: 1, padding: 10, borderRadius: 12, borderWidth: 1 },
  statIconWrap: { width: 30, height: 30, borderRadius: 8, justifyContent: "center", alignItems: "center", marginBottom: 6 },
  statItemLabel: { fontSize: 10, fontWeight: "700", color: "#475569", marginBottom: 2 },
  statItemValue: { fontSize: 13, fontWeight: "900" },
  statsCountRow: { flexDirection: "row", justifyContent: "space-between", paddingTop: 10, borderTopWidth: 1, borderColor: "#F1F5F9" },
  countBadgeItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  dotIndicator: { width: 6, height: 6, borderRadius: 3 },
  countBadgeText: { fontSize: 10, fontWeight: "700", color: "#64748B" },

  billSummaryCard: { backgroundColor: "#EFF6FF", padding: 16, borderRadius: 14, marginBottom: 16, borderWidth: 1, borderColor: "#BFDBFE" },
  billSummaryTitle: { fontSize: 15, fontWeight: "900", color: "#1E3A8A", marginBottom: 4 },
  billSummarySub: { fontSize: 12, color: "#3B82F6", lineHeight: 18 },

  emptyContainer: { alignItems: "center", justifyContent: "center", paddingVertical: 60 },
  emptyText: { marginTop: 12, fontSize: 14, fontWeight: "600", color: "#94A3B8" },

  studentCard: { flexDirection: "row", alignItems: "center", backgroundColor: "#fff", padding: 12, borderRadius: 14, marginBottom: 10, ...SHADOWS.small },
  absentCard: { backgroundColor: "#F1F5F9", opacity: 0.8 },
  avatarContainer: { position: "relative" },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: "#E2E8F0" },
  fallbackAvatar: { justifyContent: "center", alignItems: "center", backgroundColor: "#CBD5E1" },
  avatarText: { fontSize: 18, fontWeight: "800", color: "#475569" },
  exemptBadge: { position: "absolute", bottom: -2, right: -2, backgroundColor: "#DC2626", paddingHorizontal: 4, paddingVertical: 2, borderRadius: 4 },
  exemptBadgeText: { fontSize: 8, fontWeight: "900", color: "#fff" },

  studentName: { fontSize: 14, fontWeight: "900", color: "#1E293B" },
  studentSub: { fontSize: 11, color: "#64748B", marginTop: 2 },
  statusRow: { flexDirection: "row", alignItems: "center", marginTop: 4, gap: 8 },
  absentBadgeText: { fontSize: 10, fontWeight: "900", color: "#DC2626", backgroundColor: "#FEE2E2", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  exemptedText: { fontSize: 10, fontWeight: "800", color: "#D97706" },
  billText: { fontSize: 11, fontWeight: "700", color: "#475569" },
  statusBadge: { fontSize: 9, fontWeight: "900", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  paidStatus: { color: "#059669", backgroundColor: "#D1FAE5" },
  unpaidStatus: { color: "#DC2626", backgroundColor: "#FEE2E2" },

  actionRow: { flexDirection: "row", gap: 6 },
  actionButton: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  paidBtnActive: { backgroundColor: "#059669", borderColor: "#059669" },
  paidBtnInactive: { backgroundColor: "#fff", borderColor: "#059669" },
  unpaidBtnActive: { backgroundColor: "#DC2626", borderColor: "#DC2626" },
  unpaidBtnInactive: { backgroundColor: "#fff", borderColor: "#DC2626" },
  actionBtnText: { fontSize: 11, fontWeight: "800", color: "#059669" },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", padding: 20 },
  modalContent: { backgroundColor: "#fff", width: "100%", maxWidth: 420, borderRadius: 20, padding: 20, ...SHADOWS.medium },
  modalTitle: { fontSize: 18, fontWeight: "900", color: "#1E293B", marginBottom: 6 },
  modalSub: { fontSize: 12, color: "#64748B", marginBottom: 16, lineHeight: 18 },
  billItemRow: { flexDirection: "row", alignItems: "center", paddingVertical: 8, borderBottomWidth: 1, borderColor: "#F1F5F9" },
  addItemForm: { marginTop: 16, width: "100%" },
  addItemFullBtn: { backgroundColor: "#10B981", flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 10, borderRadius: 10, marginTop: 10, gap: 6 },
  addItemFullBtnText: { color: "#fff", fontSize: 13, fontWeight: "800" },
  input: { borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: "#1E293B", backgroundColor: "#F8FAFC" },
  inputLabel: { fontSize: 12, fontWeight: "800", color: "#475569", marginBottom: 6 },
  addBtn: { backgroundColor: "#2563EB", width: 44, height: 44, borderRadius: 10, justifyContent: "center", alignItems: "center" },
  modalButtons: { flexDirection: "row", justifyContent: "flex-end", marginTop: 20, gap: 12 },
  cancelBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: "#F1F5F9" },
  cancelBtnText: { color: "#64748B", fontWeight: "800", fontSize: 13 },
  saveBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: "#2563EB" },
  saveBtnText: { color: "#fff", fontWeight: "800", fontSize: 13 },

  exemptionToggleBtn: { padding: 14, borderRadius: 12, borderWidth: 1, alignItems: "center", backgroundColor: "#F8FAFC" },
  exemptActive: { backgroundColor: "#DC2626", borderColor: "#DC2626" },
  exemptInactive: { borderColor: "#CBD5E1" },
  exemptionToggleText: { fontSize: 13, fontWeight: "800", color: "#1E293B" },
});
