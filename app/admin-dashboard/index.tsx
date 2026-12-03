import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SHADOWS } from "../../constants/theme";
import { isFeatureEnabled, normalizeCategory } from "../../constants/tierPermissions";
import { useAcademicConfig } from "../../hooks/useAcademicConfig";
import { getTeacherClasses } from "../../lib/classHelpers";
import { AdminEventStats } from "../../components/admin-dashboard/AdminEventStats";
import { AdminMenuCard } from "../../components/admin-dashboard/AdminMenuCard";
import DashboardHeader from "../../components/DashboardHeader";
import { useAdminDashboard } from "../../hooks/admin-dashboard/useAdminDashboard";
import StationaryBackground from "../../components/StationaryBackground";
import { isDualRoleTeacherParent } from "../../utils/authUnify";

let lastDashboardScrollY = 0;

export default function AdminDashboard() {
  const {
    router,
    appUser,
    authLoading,
    totalUnread,
    academicRecordUnread,
    pendingAssignmentApprovalCount,
    upcomingEvents,
    eventsLoading,
    refreshing,
    brandPrimary,
    brandSecondary,
    surface,
    numColumns,
    cardWidth,
    isSmallScreen,
  } = useAdminDashboard();

  const acadConfig = useAcademicConfig();
  const scrollRef = useRef<ScrollView>(null);
  const isNavigating = useRef(false);

  useEffect(() => {
    if (lastDashboardScrollY > 0) {
      const timer = setTimeout(() => {
        scrollRef.current?.scrollTo({
          y: lastDashboardScrollY,
          animated: false,
        });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleScroll = (event: any) => {
    lastDashboardScrollY = event.nativeEvent.contentOffset.y;
  };

  const rawSections = [
    {
      title: "SCHOOL OPS 🏫",
      color: brandPrimary,
      items: [
        {
          title: "Manage Users",
          subtitle: "Manage people",
          route: "/admin-dashboard/manage-users",
          icon: "people",
          color: "#6366f1",
        },
        {
          title: "Class Registry",
          subtitle: "Setup classes",
          route: "/admin-dashboard/create-class",
          icon: "school",
          color: "#8b5cf6",
        },
        {
          title: "Generate Code",
          subtitle: "Signup codes",
          route: "/admin-dashboard/generate-code",
          icon: "key",
          color: "#ec4899",
        },
        {
          title: "School Closure",
          subtitle: "Hours & Pickups",
          route: "/admin-dashboard/school-closure",
          icon: "time",
          color: "#dc2626",
          featureId: "admin_school_closure",
        },
        {
          title: "Student ID Cards",
          subtitle: "Generate PDF ID",
          route: "/admin-dashboard/student-id-cards",
          icon: "card",
          color: "#0284c7",
        },
        {
          title: "Student Attendance",
          subtitle: "Daily logs",
          route: "/admin-dashboard/attendance-overview",
          icon: "checkmark-circle",
          color: "#10b981",
        },
        {
          title: "Teacher Stats",
          subtitle: "Performance",
          route: "/admin-dashboard/teacher-statistics",
          icon: "analytics",
          color: "#f59e0b",
          featureId: "admin_teacher_stats",
        },
        {
          title: "Staff Att. Setup",
          subtitle: "QR & GPS config",
          route: "/admin-dashboard/teacher-attendance-config",
          icon: "qr-code",
          color: "#3b82f6",
          featureId: "admin_staff_attendance",
        },
        {
          title: "Staff Attendance",
          subtitle: "GPS Check-In / Out",
          route: "/shared/scan-attendance",
          icon: "checkmark-done-circle",
          color: "#10b981",
          featureId: "admin_staff_attendance",
        },
      ],
    },
    {
      title: "FINANCE HUB 💰",
      color: "#10b981",
      items: [
        ...(appUser?.role?.toLowerCase() !== "teacher"
          ? [
              {
                title: "Fees",
                subtitle: "Billing center",
                route: "/admin-dashboard/ManageFees",
                icon: "cash",
                color: "#f59e0b",
                featureId: "admin_manage_fees",
              },
              {
                title: "Other Fees",
                subtitle: "PTA, Uniform, Books",
                route: "/admin-dashboard/StudentCharges",
                icon: "card",
                color: "#6366f1",
                featureId: "admin_other_charges",
              },
              {
                title: "Daily Financials",
                subtitle: "Feeding, Bus & Extra fees",
                route: "/shared/daily-financials",
                icon: "receipt",
                color: "#10b981",
                featureId: "admin_daily_financials",
              },
              ...(normalizeCategory(acadConfig.category) === "platinum"
                ? [
                    {
                      title: "Platinum Daily Fees",
                      subtitle: "Daily collection & attendance",
                      route: "/admin-dashboard/platinum-daily-fees",
                      icon: "today",
                      color: "#10B981",
                    },
                  ]
                : []),
              {
                title: "Financial Summary",
                subtitle: "Reports & Analytics",
                route: "/admin-dashboard/FinancialSummary",
                icon: "analytics",
                color: "#4F46E5",
                featureId: "admin_financial_summary",
              },
              {
                title: "AI Report Generator",
                subtitle: "Executive AI Reports",
                route: "/admin-dashboard/general-report-generator",
                icon: "sparkles",
                color: "#7C3AED",
              },
            ]
          : []),
        {
          title: "Expenses",
          subtitle: "Outflow logs",
          route: "/admin-dashboard/expenditure",
          icon: "trending-down",
          color: "#ef4444",
        },
        {
          title: "Payroll",
          subtitle: "Staff salaries",
          route: "/admin-dashboard/staff-payroll",
          icon: "wallet",
          color: "#0ea5e9",
          featureId: "admin_payroll",
        },
      ],
    },
    {
      title: "ACADEMIC MGMT 🎓",
      color: "#A55EEA",
      items: [
        {
          title: "Groups",
          subtitle: "Collaborations",
          route: "/teacher-dashboard/create-student-group",
          icon: "chatbubbles",
          color: "#06b6d4",
          featureId: "admin_groups",
        },
        {
          title: "Results",
          subtitle: "View records",
          route: "/admin-dashboard/view-academic-records",
          icon: "library",
          color: "#6366f1",
        },
        {
          title: "Approve Score",
          subtitle: "Score correction",
          route: "/admin-dashboard/EditStudentScores",
          icon: "create",
          color: "#06b6d4",
        },
        {
          title: "Timetables",
          subtitle: "Schedules",
          route: "/teacher-dashboard/manage-timetable",
          icon: "calendar",
          color: "#84cc16",
          featureId: "admin_timetable",
        },
        {
          title: "Term Calendar",
          subtitle: "Events & Terms",
          route: "/academic-calendar",
          icon: "calendar-outline",
          color: "#f97316",
          featureId: "admin_term_calendar",
        },
      ],
    },
    {
      title: "COMMUNICATION 📣",
      color: "#FFD93D",
      items: [
        {
          title: "Announcements",
          subtitle: "Post news",
          route: "/admin-dashboard/news",
          icon: "megaphone",
          color: "#f43f5e",
          featureId: "admin_news",
        },
        {
          title: "Staff Chat",
          subtitle: "Staff Messaging",
          route: "/admin-dashboard/staff-chat",
          icon: "chatbubbles",
          color: "#6366f1",
          featureId: "admin_staff_chat",
        },
        {
          title: "Parent Chat",
          subtitle: "Parent comms",
          route: "/admin-dashboard/chat-with-parent",
          icon: "chatbubble-ellipses",
          color: "#3b82f6",
        },
      ],
    },
  ];

  const sections = rawSections
    .map((section) => ({
      ...section,
      items: section.items.filter(
        (item) =>
          !item.featureId || isFeatureEnabled(acadConfig.category, item.featureId),
      ),
    }))
    .filter((section) => section.items.length > 0);

  if (authLoading || !appUser) {
    return (
      <View style={[styles.center, { backgroundColor: surface }]}>
        <ActivityIndicator size="large" color={brandPrimary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: "#FDFCF0" }]}>
      <StationaryBackground />
      <StatusBar barStyle="light-content" />
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {}}
          />
        }
      >
        <DashboardHeader
          brandPrimary={brandPrimary}
          brandSecondary={brandSecondary}
          appUser={appUser}
          isSmallScreen={isSmallScreen}
          welcomeText="WELCOME BACK, CHIEF! 🛡️"
          roleTag="Admin"
          tierLabel={`${(acadConfig.category || "premium").toUpperCase()} PLAN`}
          onProfilePress={() => router.push("/admin-dashboard/settings")}
          onSettingsPress={() => router.push("/admin-dashboard/settings")}
          onTeacherDashboardPress={() => router.push("/teacher-dashboard")}
          showTeacherButton={
            appUser?.role === "admin" &&
            (appUser?.assignedRoles?.includes("Teacher") ||
              getTeacherClasses(appUser).length > 0)
          }
          showParentButton={isDualRoleTeacherParent(appUser)}
          onParentDashboardPress={() => router.push("/parent-dashboard")}
        >
          {isFeatureEnabled(acadConfig.category, "admin_term_calendar") && (
            <AdminEventStats
              upcomingEvents={upcomingEvents}
              loading={eventsLoading}
              brandPrimary={brandPrimary}
              onViewAll={() => router.push("/academic-calendar")}
              onEventPress={() => router.push("/academic-calendar")}
            />
          )}
        </DashboardHeader>

        <View style={styles.contentContainer}>
          <View style={styles.content}>
            {sections.map((section, sIndex) => (
              <View key={section.title} style={{ marginBottom: 40 }}>
                <View style={styles.sectionHeader}>
                  <View
                    style={[styles.dot, { backgroundColor: section.color }]}
                  />
                  <Text style={[styles.sectionTitle, { color: section.color }]}>
                    {section.title}
                  </Text>
                </View>
                <View style={styles.grid}>
                  {section.items.map((item, iIndex) => (
                    <AdminMenuCard
                      key={item.title}
                      item={item}
                      index={sIndex * 4 + iIndex}
                      cardWidth={cardWidth}
                      isSmallScreen={isSmallScreen}
                      numColumns={numColumns}
                      totalUnread={totalUnread}
                      academicRecordUnread={academicRecordUnread}
                      pendingAssignmentApprovalCount={pendingAssignmentApprovalCount}
                      onPress={() => {
                        if (isNavigating.current) return;
                        isNavigating.current = true;
                        router.push(item.route as any);
                        setTimeout(() => { isNavigating.current = false; }, 500);
                      }}
                    />
                  ))}
                </View>
              </View>
            ))}
          </View>
        </View>
        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  scrollContent: { flexGrow: 1 },
  contentContainer: { alignItems: "center", width: "100%" },
  content: {
    paddingHorizontal: 20,
    marginTop: 25,
    width: "100%",
    maxWidth: 1100,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    gap: 12,
    paddingHorizontal: 10,
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  sectionTitle: { fontSize: 18, fontWeight: "900", letterSpacing: 0.5 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
  },
});
