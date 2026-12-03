import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { collection, doc, documentId, getDoc, getDocsFromServer, query, where } from "firebase/firestore";
import React, { useEffect, useState, useRef, useCallback } from "react";
import {
    ActivityIndicator,
    Dimensions,
    Image,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    Linking,
    Alert
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Animatable from "react-native-animatable";
import SVGIcon from "../../components/SVGIcon";
import UnreadBadge from "../../components/UnreadBadge";
import { useSchoolConfig } from "../../constants/Config";
import { getSchoolLogo } from "../../constants/Logos";
import { isFeatureEnabled } from "../../constants/tierPermissions";
import { SHADOWS } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { db } from "../../firebaseConfig";
import { useAcademicConfig } from "../../hooks/useAcademicConfig";
import useUnreadCounts from "../../hooks/useUnreadCounts";
import { isDualRoleTeacherParent } from "../../utils/authUnify";

import { AdminEventStats } from "../../components/admin-dashboard/AdminEventStats";
import DashboardHeader from "../../components/DashboardHeader";
import StationaryBackground from "../../components/StationaryBackground";
import { useUpcomingEvents } from "../../hooks/useUpcomingEvents";
import { useSchoolClosure } from "../../hooks/useSchoolClosure";

const { width } = Dimensions.get("window");

export default function ParentDashboard() {
  const router = useRouter();
  const { appUser } = useAuth();
  const acadConfig = useAcademicConfig();
  const config = useSchoolConfig();
  const { totalUnread, assignmentUnread } = useUnreadCounts();
  const { upcomingEvents, loading: eventsLoading } = useUpcomingEvents(2);
  const { isSchoolClosed } = useSchoolClosure();

  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(true);
  const [hasPreschoolChild, setHasPreschoolChild] = useState(false);
  const [outstandingFeeBalance, setOutstandingFeeBalance] = useState<number>(0);
  const [hasDailyCollectionChild, setHasDailyCollectionChild] = useState(false);
  const [dailyFeeArrears, setDailyFeeArrears] = useState<number>(0);
  const isNavigating = useRef(false);

  const {
    brandPrimary,
    brandSecondary,
    surfaceColor,
    schoolId,
    name: schoolName,
  } = config;
  const schoolLogo = getSchoolLogo(schoolId);

  const PRESCHOOL_KEYWORDS = ["CRECHE", "NURSERY", "KG", "KINDERGARTEN", "TODDLER", "PLAYGROUND", "LEVEL A", "LEVEL B", "LEVEL C", "LEVEL D", "CLASS A", "CLASS B", "CLASS C", "CLASS D"];

  useEffect(() => {
    let isMounted = true;
    if (!appUser) return;
    const fetchProfile = async () => {
      try {
        const snap = await getDoc(doc(db, "users", appUser.uid));
        if (snap.exists() && isMounted) {
          const userData = snap.data() as any;
          const p = userData.profile;
          if (p) setFullName(`${p.firstName || ""} ${p.lastName || ""}`);

          // Check for preschool children & calculate outstanding fees
          const childrenIds = userData.childrenIds || [];
          if (childrenIds.length > 0) {
            const childrenQuery = query(
              collection(db, "users"),
              where(documentId(), "in", childrenIds.slice(0, 30))
            );
            const cSnap = await getDocsFromServer(childrenQuery);

            let totalFeeBalance = 0;
            let hasDailyCollection = false;
            let totalDailyArrears = 0;

            cSnap.docs.forEach((dSnap) => {
              const childData = dSnap.data() as any;
              const tuitionBal = Math.max(0, childData.balance || 0);
              const serviceArrears = Math.max(0, childData.dailyArrears || 0);
              totalFeeBalance += (tuitionBal + serviceArrears);

              const isFeeding = childData.isFeeding === true;
              const isBus = childData.isBus === true || !!childData.busLocation;
              const takesExtra = childData.takesExtraClasses === true;

              if (isFeeding || isBus || takesExtra) {
                hasDailyCollection = true;
              }
              totalDailyArrears += serviceArrears;
            });

            if (isMounted) {
              setHasDailyCollectionChild(hasDailyCollection);
              setDailyFeeArrears(totalDailyArrears);
            }

            try {
              const feeRecordsQ = query(
                collection(db, "studentFeeRecords"),
                where("studentUid", "in", childrenIds.slice(0, 30))
              );
              const feeRecordsSnap = await getDocsFromServer(feeRecordsQ);
              feeRecordsSnap.docs.forEach((fDoc) => {
                const fData = fDoc.data() as any;
                if (fData.balance && fData.balance > 0) {
                  totalFeeBalance = Math.max(totalFeeBalance, fData.balance);
                }
              });
            } catch (feeErr) {
              // Ignore if feeRecords query is inaccessible
            }

            if (isMounted) setOutstandingFeeBalance(totalFeeBalance);

            const classIds = cSnap.docs.map(d => (d.data() as any).classId).filter(id => !!id);

            if (classIds.length > 0) {
              const cq = query(collection(db, "classes"), where(documentId(), "in", classIds));
              const clSnap = await getDocsFromServer(cq);

              const hasPreschool = clSnap.docs.some(d => {
                const cData = d.data() as any;
                const dept = (cData.department || "").toLowerCase();
                const level = String(cData.level || "").toUpperCase();
                const className = (cData.name || "").toUpperCase();

                if (dept === "pre-school") return true;
                if (["A", "B", "C", "D"].includes(level)) return true;

                const keywords = ["CRECHE", "NURSERY", "KG", "KINDERGARTEN", "TODDLER", "PLAYGROUND"];
                return keywords.some(kw => className.includes(kw));
              });
              if (isMounted) setHasPreschoolChild(hasPreschool);
            }
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    fetchProfile();
    return () => { isMounted = false; };
  }, [appUser]);

  const handleCall = async (number: string) => {
    const cleanNumber = number.replace(/[^0-9+]/g, "");
    const url = `tel:${cleanNumber}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        if (Platform.OS === 'web') {
           window.alert("Phone calls are not supported on this device.");
        } else {
           Alert.alert("Info", "Phone calls are not supported on this device.");
        }
      }
    } catch (err) {
      console.error("Linking error:", err);
    }
  };

  const phoneNumbers = config.hotline
    ? config.hotline.split("/").map((n: string) => n.trim()).filter((n: string) => !!n)
    : [];

  const rawSections = [
    {
      title: "STUDENT MONITORING 📊",
      color: "#4ECDC4",
      items: [
        {
          title: "Academic Reports",
          subtitle: "Terminal results",
          icon: "document-text",
          color: "#6366f1",
          path: "/parent-dashboard/student-academic-report",
          featureId: "parent_student_score",
        },
        ...(hasPreschoolChild ? [{
          title: "Behavioral Remarks",
          subtitle: "Behavioral records",
          icon: "happy-outline",
          color: "#ec4899",
          path: "/parent-dashboard/preschool-remarks",
          featureId: "parent_behavioral_remarks",
        }] : []),
        {
          title: "Recent Scores",
          subtitle: "Assignment marks",
          icon: "ribbon",
          color: "#f43f5e",
          path: "/parent-dashboard/assignment-scores",
          featureId: "parent_student_score",
        },
        {
          title: "Attendance",
          subtitle: "Daily tracking",
          icon: "calendar",
          color: "#10b981",
          path: "/parent-dashboard/attendance",
        },
        {
          title: "Child Pickup",
          subtitle: "6-Digit code",
          icon: "key",
          color: "#dc2626",
          path: "/parent-dashboard/pickup-request",
        },
        {
          title: "Weekly Topics",
          subtitle: "Class learning plan",
          icon: "book-outline",
          color: "#8b5cf6",
          path: "/parent-dashboard/weekly-topics",
          featureId: "parent_weekly_topics",
        },
        {
          title: "Digital Wellbeing",
          subtitle: "Screen time guide",
          icon: "shield-checkmark",
          color: "#10b981",
          path: "/parent-dashboard/digital-wellbeing",
        },
      ],
    },
    {
      title: "FINANCE & NEWS 💰",
      color: "#FFD93D",
      items: [
        {
          title: "Academic Calendar",
          subtitle: "Events & Holidays",
          icon: "calendar-outline",
          color: "#f97316",
          path: "/academic-calendar",
        },
        {
          title: "School Fees",
          subtitle: "Balance breakdown",
          icon: "wallet",
          color: "#f59e0b",
          path: "/parent-dashboard/student-fee-history",
          featureId: "parent_fee_history",
        },
        ...(hasDailyCollectionChild
          ? [
              {
                title: "Daily Collection Fees",
                subtitle: "Daily fees & arrears",
                icon: "calendar-outline",
                color: "#10b981",
                path: "/parent-dashboard/daily-fees",
              },
            ]
          : []),
        {
          title: "Payment Receipts",
          subtitle: "Transaction history",
          icon: "receipt",
          color: "#10b981",
          path: "/parent-dashboard/payment-receipts",
        },
        {
          title: "School News",
          subtitle: "Announcements",
          icon: "megaphone",
          color: "#8b5cf6",
          path: "/parent-dashboard/NewsScreen",
          featureId: "parent_news",
        },
      ],
    },
    {
      title: "COMMUNICATION 🚀",
      color: "#FF9F43",
      items: [
        {
          title: "Teachers",
          subtitle: "Chat with staff",
          icon: "chatbubbles",
          color: "#3b82f6",
          path: "/parent-dashboard/chat-with-teacher",
          featureId: "parent_chat_teacher",
        },
        {
          title: "Admin Support",
          subtitle: "Office enquiries",
          icon: "shield-checkmark",
          color: "#ec4899",
          path: "/parent-dashboard/chat-with-admin",
        },
      ],
    },
  ];

  const sections = rawSections
    .map((section) => ({
      ...section,
      items: section.items.filter(
        (item) =>
          !item.featureId ||
          isFeatureEnabled(acadConfig.category, item.featureId),
      ),
    }))
    .filter((section) => section.items.length > 0);

  if (loading)
    return (
      <View style={[styles.center, { backgroundColor: surfaceColor }]}>
        <ActivityIndicator size="large" color={brandPrimary} />
      </View>
    );

  const getColumns = () => {
    if (width >= 1200) return 5;
    if (width >= 900) return 4;
    if (width >= 600) return 3;
    return 2;
  };

  const numColumns = getColumns();
  const gap = 12;
  const sidePadding = 20;
  const totalGapSpace = (numColumns - 1) * gap;
  const availableWidth = Math.min(1200, width) - sidePadding * 2;
  const cardWidth = (availableWidth - totalGapSpace) / numColumns;
  const isSmallScreen = width < 380;

  const renderCard = (item: any, index: number) => (
    <Animatable.View
      animation="bounceIn"
      duration={800}
      delay={index * 50}
      key={item.title}
      style={{ width: cardWidth, marginBottom: 10 }}
    >
      <TouchableOpacity
        style={[styles.menuCard, { borderBottomColor: item.color + "40" }]}
        onPress={() => {
          if (isNavigating.current) return;
          isNavigating.current = true;
          router.push(item.path as any);
          setTimeout(() => { isNavigating.current = false; }, 500);
        }}
        activeOpacity={0.8}
      >
        <LinearGradient
          colors={["#FFFFFF", item.color + "05"]}
          style={styles.cardGradient}
        >
          <View
            style={[
              styles.iconBox,
              {
                backgroundColor: item.color + "20",
                width: isSmallScreen ? 42 : 48,
                height: isSmallScreen ? 42 : 48,
                borderRadius: isSmallScreen ? 14 : 16,
              },
            ]}
          >
            <SVGIcon
              name={item.icon}
              size={numColumns > 3 ? 24 : isSmallScreen ? 20 : 22}
              color={item.color}
            />
          </View>
          <View style={styles.cardInfo}>
            <Text
              style={[
                styles.menuText,
                { fontSize: isSmallScreen ? 13 : 15 },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {item.title}
            </Text>
            <Text
              style={[
                styles.menuSubtitle,
                { color: item.color, fontSize: isSmallScreen ? 9 : 10 },
              ]}
              numberOfLines={1}
            >
              {item.subtitle}
            </Text>
          </View>
          {item.path && item.path.includes("chat") && totalUnread > 0 ? (
            <View style={styles.badgePos}>
              <UnreadBadge count={totalUnread} />
            </View>
          ) : null}
          {item.path && item.path.includes("assignment") && assignmentUnread > 0 ? (
            <View style={styles.badgePos}>
              <UnreadBadge count={assignmentUnread} />
            </View>
          ) : null}
        </LinearGradient>
      </TouchableOpacity>
    </Animatable.View>
  );

  return (
    <View style={[styles.container, { backgroundColor: "#FDFCF0" }]}>
      <StationaryBackground />
      <StatusBar barStyle="light-content" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <DashboardHeader
          brandPrimary={brandPrimary}
          brandSecondary={brandSecondary}
          appUser={appUser}
          isSmallScreen={isSmallScreen}
          welcomeText="WELCOME BACK,"
          roleTag="Parent"
          onProfilePress={() => router.push("/parent-dashboard/settings")}
          onSettingsPress={() => router.push("/parent-dashboard/settings")}
          showTeacherButton={isDualRoleTeacherParent(appUser)}
          onTeacherDashboardPress={() => router.push("/teacher-dashboard")}
        >
          <Animatable.View animation="fadeInUp" delay={400} style={styles.headerContactInfo}>
              <View style={styles.headerContactItem}>
                <SVGIcon name="business-outline" size={14} color="#fff" />
                <Text style={[styles.headerContactText, { flex: 1 }]} numberOfLines={1}>
                  {config.address}
                </Text>
              </View>
              <View style={styles.headerContactRow}>
                {phoneNumbers.map((phone: string, index: number) => (
                  <TouchableOpacity
                    key={phone}
                    style={styles.headerContactItem}
                    onPress={() => handleCall(phone)}
                    activeOpacity={0.7}
                  >
                    <SVGIcon name="call" size={13} color="#fff" />
                    <Text style={styles.headerContactText}>{phone}</Text>
                  </TouchableOpacity>
                ))}
                {config.email && (
                  <View style={styles.headerContactItem}>
                    <SVGIcon name="mail-outline" size={13} color="#fff" />
                    <Text style={styles.headerContactText}>{config.email}</Text>
                  </View>
                )}
              </View>
          </Animatable.View>

          <AdminEventStats
            upcomingEvents={upcomingEvents}
            loading={eventsLoading}
            brandPrimary={brandPrimary}
            onViewAll={() => router.push("/academic-calendar")}
            onEventPress={() => router.push("/academic-calendar")}
          />
        </DashboardHeader>

        <View style={styles.contentContainer}>
          <View style={styles.mainContent}>
            {isSchoolClosed && (
              <Animatable.View animation="fadeInDown" duration={600} style={[styles.notificationBanner, { backgroundColor: "#FEF2F2", borderColor: "#EF4444", marginBottom: 16 }]}>
                <TouchableOpacity
                  style={styles.bannerContent}
                  onPress={() => router.push("/parent-dashboard/pickup-request" as any)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.bannerIconBox, { backgroundColor: "#FEE2E2" }]}>
                    <SVGIcon name="key" size={22} color="#DC2626" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.bannerTitle, { color: "#991B1B" }]}>School is Closed 🏫</Text>
                    <Text style={[styles.bannerText, { color: "#7F1D1D" }]}>
                      School closed time reached. Tap here to generate your child pickup 6-digit code.
                    </Text>
                  </View>
                  <SVGIcon name="chevron-forward" size={18} color="#DC2626" />
                </TouchableOpacity>
              </Animatable.View>
            )}

            {outstandingFeeBalance > 0 && isFeatureEnabled(acadConfig.category, "parent_fee_history") && (
              <Animatable.View animation="fadeInDown" duration={600} style={[styles.notificationBanner, { backgroundColor: "#FEF2F2", borderColor: "#FCA5A5", marginBottom: 16 }]}>
                <TouchableOpacity
                  style={styles.bannerContent}
                  onPress={() => router.push("/parent-dashboard/student-fee-history" as any)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.bannerIconBox, { backgroundColor: "#FEE2E2" }]}>
                    <SVGIcon name="wallet" size={22} color="#EF4444" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.bannerTitle, { color: "#991B1B" }]}>Outstanding School Fees Notice 💳</Text>
                    <Text style={[styles.bannerText, { color: "#7F1D1D" }]}>
                      You have an unpaid balance of ₵{outstandingFeeBalance.toLocaleString("en-US", { minimumFractionDigits: 2 })}. Tap to view balance breakdown.
                    </Text>
                  </View>
                  <SVGIcon name="chevron-forward" size={18} color="#EF4444" />
                </TouchableOpacity>
              </Animatable.View>
            )}

            {dailyFeeArrears > 0 && (
              <Animatable.View animation="fadeInDown" duration={600} style={[styles.notificationBanner, { backgroundColor: "#FFFBEB", borderColor: "#F59E0B", marginBottom: 16 }]}>
                <TouchableOpacity
                  style={styles.bannerContent}
                  onPress={() => router.push("/parent-dashboard/daily-fees" as any)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.bannerIconBox, { backgroundColor: "#FEF3C7" }]}>
                    <SVGIcon name="calendar-outline" size={22} color="#D97706" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.bannerTitle, { color: "#92400E" }]}>Daily Fee Arrears Notice 🍲🚌📚</Text>
                    <Text style={[styles.bannerText, { color: "#B45309" }]}>
                      Unpaid daily collection arrears of ₵{dailyFeeArrears.toLocaleString("en-US", { minimumFractionDigits: 2 })}. Tap to view daily breakdown & accumulated payment.
                    </Text>
                  </View>
                  <SVGIcon name="chevron-forward" size={18} color="#D97706" />
                </TouchableOpacity>
              </Animatable.View>
            )}

            {assignmentUnread > 0 && (
              <Animatable.View animation="fadeInDown" duration={600} style={styles.notificationBanner}>
                <TouchableOpacity
                  style={styles.bannerContent}
                  onPress={() => router.push("/parent-dashboard/assignment-scores" as any)}
                  activeOpacity={0.8}
                >
                  <View style={styles.bannerIconBox}>
                    <SVGIcon name="alert-circle" size={22} color="#F59E0B" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bannerTitle}>Pending Child Assignment(s)!</Text>
                    <Text style={styles.bannerText}>
                      Your child has {assignmentUnread} unattended assignment(s) waiting to be completed.
                    </Text>
                  </View>
                  <SVGIcon name="chevron-forward" size={18} color="#94A3B8" />
                </TouchableOpacity>
              </Animatable.View>
            )}

            {sections.map((section, sIndex) => (
              <View key={section.title} style={{ marginBottom: 40 }}>
                <View style={styles.sectionHeader}>
                  <View style={[styles.dot, { backgroundColor: section.color }]} />
                  <Text style={[styles.sectionTitle, { color: section.color }]}>
                    {section.title}
                  </Text>
                </View>
                <View style={styles.grid}>
                  {section.items.map((item, index) =>
                    renderCard(item, index + sIndex * 3)
                  )}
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
  mainContent: {
    paddingHorizontal: 20,
    marginTop: 25,
    width: "100%",
    maxWidth: 1100,
  },
  headerContactInfo: {
    marginTop: 20,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.2)",
    gap: 12,
  },
  headerContactItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerContactText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
    opacity: 0.9,
  },
  headerContactRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 20,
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
  notificationBanner: {
    backgroundColor: "#FEF3C7",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "#F59E0B",
    marginBottom: 25,
    overflow: "hidden",
    ...SHADOWS.medium,
  },
  bannerContent: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 12,
  },
  bannerIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#FDE68A",
    justifyContent: "center",
    alignItems: "center",
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: "#92400E",
    marginBottom: 2,
  },
  bannerText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#B45309",
    lineHeight: 16,
  },
  menuCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    overflow: "hidden",
    ...SHADOWS.medium,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderBottomWidth: 4,
    minHeight: 110,
    width: "100%",
  },
  cardGradient: {
    flex: 1,
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBox: {
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  cardInfo: { alignItems: "center" },
  menuText: {
    fontSize: 16,
    fontWeight: "900",
    color: "#1E293B",
    textAlign: "center",
  },
  menuSubtitle: {
    fontSize: 11,
    marginTop: 4,
    fontWeight: "800",
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 10,
    overflow: 'hidden'
  },
  badgePos: { position: "absolute", top: 15, right: 15 },
});
