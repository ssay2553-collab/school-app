import { useRouter } from "expo-router";
import {
  collection,
  getDocsFromServer,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import moment from "moment";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import {
  ActivityIndicator,
  Dimensions,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import SVGIcon from "../../components/SVGIcon";
import { TierProtectedRoute } from "../../components/TierProtectedRoute";
import { COLORS, SHADOWS } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { db } from "../../firebaseConfig";
import { sortClasses, getTeacherClasses } from "../../lib/classHelpers";
import { useSchoolOperations } from "../../hooks/useSchoolOperations";

const { width } = Dimensions.get("window");

const VIBE = {
  primary: "#4F46E5",
  secondary: "#F59E0B",
  success: "#10B981",
  info: "#0EA5E9",
  purple: "#8B5CF6",
  bg: "#F1F5F9",
  surface: "#FFFFFF",
  text: "#0F172A",
  muted: "#64748B",
  border: "#E2E8F0",
  cardBg: "#FFFFFF",
  successLight: "#ECFDF5",
  infoLight: "#F0F9FF",
  purpleLight: "#F5F3FF",
  primaryLight: "#EEF2FF",
};

type CategoryStats = {
  feeding: number;
  bus: number;
  extraClasses: number;
  totalStudents: number;
  recordedToday: number;
};

type BusLocationGroup = {
  location: string;
  count: number;
  students: string[];
};

export default function DailyFinancials() {
  const router = useRouter();
  const { appUser } = useAuth();
  const { showToast } = useToast();
  const { getOperationalStatus } = useSchoolOperations();

  const isTeacherRole = appUser?.role === "teacher";

  // ACCESS CONTROL LOGIC
  const currentUserRole = appUser?.adminRole?.toLowerCase() || "";
  const isSuperAdmin = [
    "proprietor",
    "proprietress",
    "manager",
    "headmaster",
    "headmistress",
    "administrator",
    "director",
    "accountant",
    "bursar",
    "admin",
    "super admin",
    "superadmin",
  ].includes(currentUserRole);

  const isTeacherOnDuty = !!(appUser as any)?.isTeacherOnDuty;
  const canAccessAllClasses = isSuperAdmin || isTeacherOnDuty;

  const feedingPermission = appUser?.permissions?.["feeding"] || "deny";
  const busFeePermission = appUser?.permissions?.["record-bus-fee"] || "deny";
  const extraClassesPermission =
    appUser?.permissions?.["record-extra-classes"] || "deny";

  const canView =
    canAccessAllClasses ||
    feedingPermission !== "deny" ||
    busFeePermission !== "deny" ||
    extraClassesPermission !== "deny";

  const canViewFeeding =
    canAccessAllClasses || feedingPermission !== "deny";
  const canViewBus =
    canAccessAllClasses || busFeePermission !== "deny";
  const canViewExtraClasses =
    canAccessAllClasses || extraClassesPermission !== "deny";

  const isNavigating = useRef(false);

  const handleBack = () => {
    if (isNavigating.current) return;
    isNavigating.current = true;
    if (appUser?.role === "admin") {
      router.replace("/admin-dashboard");
    } else if (appUser?.role === "teacher") {
      router.replace("/teacher-dashboard");
    } else if (appUser?.role === "staff") {
      router.replace("/staff-dashboard");
    } else {
      router.back();
    }
    setTimeout(() => { isNavigating.current = false; }, 500);
  };

  useEffect(() => {
    if (appUser && !canView) {
      showToast({
        message:
          "Access Denied: You do not have permission to view Daily Financials.",
        type: "error",
      });
      handleBack();
    }
  }, [appUser, canView]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const dateStr = moment(selectedDate).format("YYYY-MM-DD");
  const opStatus = getOperationalStatus(dateStr);

  // Determine initial class selection and assigned classes
  const teacherClasses = useMemo(() => {
    return getTeacherClasses(appUser);
  }, [appUser]);

  const [selectedClassId, setSelectedClassId] = useState<string>("all");
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);

  // Derived effective class IDs for queries
  const effectiveClassIds = useMemo(() => {
    if (canAccessAllClasses) {
      return selectedClassId === "all" ? [] : [selectedClassId];
    }
    return selectedClassId === "all" ? teacherClasses : [selectedClassId];
  }, [canAccessAllClasses, selectedClassId, teacherClasses]);

  const [stats, setStats] = useState<CategoryStats>({
    feeding: 0,
    bus: 0,
    extraClasses: 0,
    totalStudents: 0,
    recordedToday: 0,
  });
  const [busLocations, setBusLocations] = useState<BusLocationGroup[]>([]);

  // Load classes
  useEffect(() => {
    const q = collection(db, "classes");
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        name: (d.data() as any).name || d.id,
      }));
      setClasses(sortClasses(list));
    });
    return () => unsub();
  }, []);

  // Load stats for selected date
  const loadStats = useCallback(async () => {
    try {
      // Build base query for students
      let studentQuery = query(
        collection(db, "users"),
        where("role", "==", "student"),
        where("status", "in", ["active", "pending_activation"]),
      );

      if (effectiveClassIds.length > 0) {
        if (effectiveClassIds.length === 1) {
          studentQuery = query(
            studentQuery,
            where("classId", "==", effectiveClassIds[0]),
          );
        } else {
          studentQuery = query(
            studentQuery,
            where("classId", "in", effectiveClassIds),
          );
        }
      } else if (!isSuperAdmin) {
        setStats({
          feeding: 0,
          bus: 0,
          extraClasses: 0,
          totalStudents: 0,
          recordedToday: 0,
        });
        setBusLocations([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const studentSnap = await getDocsFromServer(studentQuery as any);
      let students = studentSnap.docs.map((d) => ({
        uid: d.id,
        ...(d.data() as any),
      }));

      // Fetch attendance to exclude absent students from counts
      try {
        let attendanceQuery = query(
          collection(db, "attendance"),
          where("date", "==", dateStr),
        );

        if (effectiveClassIds.length > 0) {
          if (effectiveClassIds.length === 1) {
            attendanceQuery = query(
              attendanceQuery,
              where("classId", "==", effectiveClassIds[0]),
            );
          } else {
            attendanceQuery = query(
              attendanceQuery,
              where("classId", "in", effectiveClassIds),
            );
          }
        }

        const attendanceSnap = await getDocsFromServer(attendanceQuery);
        const absentUids = new Set<string>();
        attendanceSnap.docs.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.students) {
            Object.entries(data.students).forEach(([uid, att]: [string, any]) => {
              if (att.status === "absent") {
                absentUids.add(uid);
              }
            });
          }
        });

        if (absentUids.size > 0) {
          students = students.filter((s) => !absentUids.has(s.uid));
        }
      } catch (attError) {
        console.error("Error fetching attendance for stats:", attError);
      }

      // Count students by category
      const feedingCount = students.filter((s) => s.isFeeding).length;
      const busCount = students.filter((s) => s.takesBus).length;
      const extraClassesCount = students.filter(
        (s) => s.takesExtraClasses,
      ).length;

      // Get today's records
      let recordsQuery = query(
        collection(db, "dailyFinancials"),
        where("date", "==", dateStr),
      );

      if (effectiveClassIds.length > 0) {
        if (effectiveClassIds.length === 1) {
          recordsQuery = query(
            recordsQuery,
            where("classId", "==", effectiveClassIds[0]),
          );
        } else {
          recordsQuery = query(
            recordsQuery,
            where("classId", "in", effectiveClassIds),
          );
        }
      }

      const recordsSnap = await getDocsFromServer(recordsQuery as any);
      const recordedToday = recordsSnap.docs.length;

      // Get bus locations grouping
      const locationMap = new Map<string, string[]>();
      students
        .filter((s) => s.takesBus)
        .forEach((s) => {
          const loc = s.busLocation || "No Location";
          if (!locationMap.has(loc)) {
            locationMap.set(loc, []);
          }
          locationMap
            .get(loc)!
            .push(
              `${s.profile?.firstName || ""} ${s.profile?.lastName || ""}`.trim(),
            );
        });

      const busLocGroups: BusLocationGroup[] = [];
      locationMap.forEach((studentsList, location) => {
        busLocGroups.push({
          location,
          count: studentsList.length,
          students: studentsList,
        });
      });
      busLocGroups.sort((a, b) => a.location.localeCompare(b.location));

      setStats({
        feeding: feedingCount,
        bus: busCount,
        extraClasses: extraClassesCount,
        totalStudents: students.length,
        recordedToday,
      });
      setBusLocations(busLocGroups);
    } catch (e) {
      console.error("Error loading stats:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [dateStr, effectiveClassIds, isSuperAdmin]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const canAccessStats = isSuperAdmin || teacherClasses.length > 0;

  const handleCategoryPress = (route: string) => {
    if (isNavigating.current) return;
    if (opStatus.isBlocked) {
      showToast({
        message: `Daily Financials Paused: ${opStatus.statusTitle}. Fee collection is disabled on off-days.`,
        type: "error",
      });
      return;
    }
    isNavigating.current = true;
    router.push(route as any);
    setTimeout(() => { isNavigating.current = false; }, 500);
  };

  const renderCategoryCard = (
    title: string,
    subtitle: string,
    count: number,
    icon: string,
    color: string,
    route: string,
    canAccess: boolean,
  ) => (
    <TouchableOpacity
      style={[styles.categoryCard, opStatus.isBlocked && { opacity: 0.6 }]}
      onPress={() => handleCategoryPress(route)}
      activeOpacity={0.7}
    >
      <View style={[styles.categoryIconBox, { backgroundColor: color + "10" }]}>
        <SVGIcon name={icon} size={28} color={color} />
      </View>
      <View style={styles.categoryInfo}>
        <Text style={styles.categoryTitle}>{title}</Text>
        <Text style={styles.categorySubtitle}>{subtitle}</Text>
      </View>
      <View style={styles.categoryRight}>
        {isSuperAdmin && (
          <View style={styles.categoryBadge}>
            <Text style={[styles.categoryBadgeText, { color }]}>{count}</Text>
            <Text style={styles.categoryBadgeLabel}>Students</Text>
          </View>
        )}
        <View style={styles.chevronBox}>
          <SVGIcon name="chevron-forward" size={18} color={VIBE.muted} />
        </View>
      </View>
    </TouchableOpacity>
  );

  if (!canView) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.errorContainer}>
          <SVGIcon
            name="lock-closed"
            size={60}
            color={COLORS.secondary || "#c53b59"}
          />
          <Text style={styles.errorTitle}>Access Denied</Text>
          <Text style={styles.errorSub}>
            You do not have the required permissions to view Daily Financials.
          </Text>
          <TouchableOpacity style={styles.errorButton} onPress={handleBack}>
            <Text style={styles.errorButtonText}>Return to Dashboard</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <TierProtectedRoute featureId="admin_daily_financials">
      <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
        <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backButton}
        >
          <SVGIcon name="arrow-back" size={24} color={COLORS.primary} />
        </TouchableOpacity>
        <View style={styles.headerTitle}>
          <Text style={styles.headerTitleText}>Daily Financials</Text>
          <Text style={styles.headerSubtitle}>
            Record feeding, bus & extra classes fees
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => setShowDatePicker(true)}
          style={styles.dateButton}
        >
          <SVGIcon name="calendar" size={20} color={COLORS.primary} />
          <Text style={styles.dateButtonText}>
            {moment(selectedDate).format("MMM DD")}
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                await loadStats();
              }}
            />
          }
        >
          {/* Lock Banner for Off-Days */}
          {opStatus.isBlocked && (
            <View style={styles.offDayLockBanner}>
              <SVGIcon name="lock-closed" size={20} color="#d97706" />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.offDayLockTitle}>🔒 DAILY FINANCIAL TRANSACTIONS PAUSED ({opStatus.statusTitle.toUpperCase()})</Text>
                <Text style={styles.offDayLockSub}>
                  Financial transactions and daily fee collections are automatically paused today to preserve financial records during {opStatus.statusTitle}.
                </Text>
              </View>
            </View>
          )}

          {/* Class Filter */}
          {(isSuperAdmin || teacherClasses.length > 0) && (
            <View style={styles.filterSection}>
              <Text style={styles.filterLabel}>Filter by Class:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <TouchableOpacity
                  style={[
                    styles.classChip,
                    selectedClassId === "all" && {
                      backgroundColor: COLORS.primary,
                    },
                  ]}
                  onPress={() => setSelectedClassId("all")}
                >
                  <Text
                    style={[
                      styles.classChipText,
                      selectedClassId === "all" && { color: "#fff" },
                    ]}
                  >
                    {isSuperAdmin ? "All Classes" : "My Classes"}
                  </Text>
                </TouchableOpacity>
                {classes
                  .filter((c) => isSuperAdmin || teacherClasses.includes(c.id))
                  .map((c) => (
                    <TouchableOpacity
                      key={c.id}
                      style={[
                        styles.classChip,
                        selectedClassId === c.id && {
                          backgroundColor: COLORS.primary,
                        },
                      ]}
                      onPress={() => setSelectedClassId(c.id)}
                    >
                      <Text
                        style={[
                          styles.classChipText,
                          selectedClassId === c.id && { color: "#fff" },
                        ]}
                      >
                        {c.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
              </ScrollView>
            </View>
          )}

          {/* Summary Stats */}
          {canAccessStats && (
            <>
              <View style={styles.summaryGrid}>
                <View style={styles.summaryCard}>
                  <Text style={styles.summaryValue}>{stats.totalStudents}</Text>
                  <Text style={styles.summaryLabel}>Total Students</Text>
                </View>
                <View
                  style={[
                    styles.summaryCard,
                    { backgroundColor: VIBE.successLight },
                  ]}
                >
                  <Text style={[styles.summaryValue, { color: VIBE.success }]}>
                    {stats.feeding}
                  </Text>
                  <Text style={styles.summaryLabel}>Feeding</Text>
                </View>
                <View
                  style={[
                    styles.summaryCard,
                    { backgroundColor: VIBE.infoLight },
                  ]}
                >
                  <Text style={[styles.summaryValue, { color: VIBE.info }]}>
                    {stats.bus}
                  </Text>
                  <Text style={styles.summaryLabel}>Bus</Text>
                </View>
                <View
                  style={[
                    styles.summaryCard,
                    { backgroundColor: VIBE.purpleLight },
                  ]}
                >
                  <Text style={[styles.summaryValue, { color: VIBE.purple }]}>
                    {stats.extraClasses}
                  </Text>
                  <Text style={styles.summaryLabel}>Extra Classes</Text>
                </View>
              </View>

              <View
                style={[
                  styles.summaryCardFull,
                  {
                    backgroundColor: VIBE.primaryLight,
                  },
                ]}
              >
                <Text style={[styles.summaryValue, { color: VIBE.primary }]}>
                  {stats.recordedToday}
                </Text>
                <Text style={styles.summaryLabel}>Recorded Today</Text>
              </View>
            </>
          )}

          {/* Category Cards */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Fee Categories</Text>
            <Text style={styles.sectionSubtitle}>
              Select a category to record fees
            </Text>

            {canViewFeeding &&
              renderCategoryCard(
                "Feeding Fees",
                "Daily meal fees",
                stats.feeding,
                "restaurant",
                VIBE.success,
                "/shared/feeding-fees",
                true,
              )}

            {canViewBus &&
              renderCategoryCard(
                "Bus Fees",
                "Transportation fees",
                stats.bus,
                "bus",
                VIBE.info,
                "/shared/bus-fees",
                true,
              )}

            {canViewExtraClasses &&
              renderCategoryCard(
                "Extra Classes",
                "Additional classes fees",
                stats.extraClasses,
                "book",
                VIBE.purple,
                "/shared/extra-classes-fees",
                true,
              )}

            {canView &&
              renderCategoryCard(
                "Daily Fees Ledger",
                "Per-class daily billing, payments & days arrears",
                stats.totalStudents,
                "newspaper",
                VIBE.primary,
                "/shared/daily-ledger",
                true,
              )}
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  </TierProtectedRoute>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: VIBE.bg },
  centerContent: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: VIBE.surface,
    borderBottomWidth: 1,
    borderBottomColor: VIBE.border,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: VIBE.bg,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  headerTitle: { flex: 1 },
  headerTitleText: { fontSize: 20, fontWeight: "800", color: VIBE.text },
  headerSubtitle: { fontSize: 12, color: VIBE.muted, marginTop: 1 },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: VIBE.primary + "10",
    borderRadius: 12,
    gap: 6,
  },
  dateButtonText: { fontSize: 13, fontWeight: "700", color: VIBE.primary },
  offDayLockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 20,
    marginTop: 16,
  },
  offDayLockTitle: { fontSize: 12, fontWeight: '800', color: '#d97706' },
  offDayLockSub: { fontSize: 11, color: '#92400e', marginTop: 2, lineHeight: 15 },
  filterSection: {
    paddingVertical: 16,
    paddingLeft: 20,
    backgroundColor: VIBE.surface,
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: VIBE.muted,
    marginBottom: 10,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  classChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: VIBE.bg,
    marginRight: 10,
    borderWidth: 1,
    borderColor: "transparent",
  },
  classChipText: { fontSize: 13, fontWeight: "600", color: VIBE.muted },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    paddingHorizontal: 20,
    marginTop: 20,
  },
  summaryCard: {
    width: "48%",
    backgroundColor: VIBE.surface,
    padding: 16,
    borderRadius: 20,
    alignItems: "flex-start",
    ...SHADOWS.medium,
  },
  summaryCardFull: {
    marginHorizontal: 20,
    marginTop: 12,
    backgroundColor: VIBE.surface,
    padding: 16,
    borderRadius: 20,
    alignItems: "flex-start",
    ...SHADOWS.medium,
  },
  summaryValue: { fontSize: 24, fontWeight: "900", color: VIBE.text },
  summaryLabel: {
    fontSize: 11,
    color: VIBE.muted,
    marginTop: 4,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  section: { padding: 20 },
  sectionTitle: { fontSize: 18, fontWeight: "800", color: VIBE.text },
  sectionSubtitle: {
    fontSize: 14,
    color: VIBE.muted,
    marginTop: 4,
    marginBottom: 16,
  },
  categoryCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: VIBE.surface,
    padding: 16,
    borderRadius: 24,
    marginBottom: 16,
    ...SHADOWS.medium,
  },
  categoryIconBox: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  categoryInfo: { flex: 1 },
  categoryTitle: { fontSize: 16, fontWeight: "800", color: VIBE.text },
  categorySubtitle: { fontSize: 13, color: VIBE.muted, marginTop: 2 },
  categoryRight: { flexDirection: "row", alignItems: "center", gap: 12 },
  categoryBadge: { alignItems: "flex-end" },
  categoryBadgeText: { fontSize: 18, fontWeight: "900" },
  categoryBadgeLabel: { fontSize: 10, color: VIBE.muted, fontWeight: "600" },
  chevronBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: VIBE.bg,
    justifyContent: "center",
    alignItems: "center",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 30,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1E293B",
    marginTop: 20,
  },
  errorSub: {
    fontSize: 16,
    color: "#64748B",
    textAlign: "center",
    marginTop: 10,
    marginBottom: 30,
  },
  errorButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 25,
    paddingVertical: 15,
    borderRadius: 15,
    ...SHADOWS.medium,
  },
  errorButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#fff",
  },
});
