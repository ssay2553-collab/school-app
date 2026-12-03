import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useRef } from "react";
import {
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import * as Animatable from "react-native-animatable";
import { SafeAreaView } from "react-native-safe-area-context";
import SVGIcon from "../../components/SVGIcon";
import { TierProtectedRoute } from "../../components/TierProtectedRoute";
import { SCHOOL_CONFIG } from "../../constants/Config";
import { COLORS, SHADOWS } from "../../constants/theme";
import { VIBE } from "../../constants/admin-dashboard/ManageFeesStyles";

export default function StudentCharges() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isNavigating = useRef(false);
  const primaryBrand = SCHOOL_CONFIG.primaryColor || COLORS.primary || VIBE.primary;
  const secondaryBrand = SCHOOL_CONFIG.secondaryColor || primaryBrand;

  const charges = [
    {
      title: "Admission Fees",
      subtitle: "New admissions & registration billing",
      tag: "ADMISSIONS",
      icon: "person-add",
      route: "/admin-dashboard/AdmissionCharges",
      color: "#6366F1",
    },
    {
      title: "PTA Dues",
      subtitle: "Bulk & term billing for PTA",
      tag: "PTA DUES",
      icon: "people",
      route: "/admin-dashboard/PTACharges",
      color: "#F59E0B",
    },
    {
      title: "Uniforms",
      subtitle: "Main, Lacoste, PE Kit & gear",
      tag: "UNIFORMS",
      icon: "shirt",
      route: "/admin-dashboard/UniformCharges",
      color: "#10B981",
    },
    {
      title: "Maintenance Fee",
      subtitle: "Facility & class maintenance billing",
      tag: "MAINTENANCE",
      icon: "construct",
      route: "/admin-dashboard/MaintenanceCharges",
      color: "#EF4444",
    },
    {
      title: "Books Fee",
      subtitle: "Textbooks, workbooks & materials",
      tag: "BOOKS",
      icon: "book",
      route: "/admin-dashboard/BooksCharges",
      color: "#3B82F6",
    },
    {
      title: "Other Fees",
      subtitle: "Graduation, field trips & custom charges",
      tag: "MISC & OTHER",
      icon: "ellipsis-horizontal",
      route: "/admin-dashboard/OtherCharges",
      color: "#8B5CF6",
    },
  ];

  const numColumns = width > 700 ? 3 : width > 420 ? 2 : 1;
  const cardWidth = numColumns === 1 ? width - 40 : (width - 40 - (numColumns - 1) * 15) / numColumns;

  return (
    <TierProtectedRoute featureId="admin_other_charges">
      <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
        <StatusBar barStyle="light-content" />
        <View style={styles.header}>
          <LinearGradient
            colors={[primaryBrand, secondaryBrand]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.headerTop}
          >
            <View style={styles.navBar}>
              <TouchableOpacity
                onPress={() => {
                  if (isNavigating.current) return;
                  isNavigating.current = true;
                  router.replace("/admin-dashboard/");
                  setTimeout(() => {
                    isNavigating.current = false;
                  }, 500);
                }}
                style={styles.headerIconBtn}
                activeOpacity={0.7}
              >
                <SVGIcon name="arrow-back" size={24} color="#fff" />
              </TouchableOpacity>
              <View style={styles.titleCenter}>
                <Text style={styles.headerTitle}>Student Charges</Text>
                <Text style={styles.headerSub}>CATEGORY BILLING HUB</Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  if (isNavigating.current) return;
                  isNavigating.current = true;
                  router.push("/admin-dashboard/ManageFees");
                  setTimeout(() => {
                    isNavigating.current = false;
                  }, 500);
                }}
                style={styles.headerIconBtn}
                activeOpacity={0.7}
              >
                <SVGIcon name="cash" size={22} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Quick Hub Summary Banner */}
            <View style={styles.summaryBanner}>
              <View style={styles.summaryBannerLeft}>
                <View style={styles.summaryIconWrap}>
                  <SVGIcon name="wallet" size={22} color="#fff" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.summaryBannerTitle}>Billing & Balances Overview</Text>
                  <Text style={styles.summaryBannerSub}>
                    Track billed totals, collected revenue, and outstanding student balances across all 6 fee categories.
                  </Text>
                </View>
              </View>
              <View style={styles.categoryCountBadge}>
                <Text style={styles.categoryCountText}>6 CATEGORIES</Text>
              </View>
            </View>
          </LinearGradient>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>SELECT FEE CATEGORY</Text>
            <Text style={styles.sectionSub}>View billed, collected & balance totals</Text>
          </View>

          <View style={styles.grid}>
            {charges.map((item, index) => (
              <Animatable.View
                key={item.title}
                animation="fadeInUp"
                delay={index * 80}
                useNativeDriver={false}
                style={[styles.cardWrapper, { width: cardWidth }]}
              >
                <TouchableOpacity
                  style={[styles.card, { borderColor: item.color + "30" }]}
                  activeOpacity={0.75}
                  onPress={() => {
                    if (isNavigating.current) return;
                    isNavigating.current = true;
                    router.push(item.route as any);
                    setTimeout(() => {
                      isNavigating.current = false;
                    }, 800);
                  }}
                >
                  <View style={styles.cardHeaderRow}>
                    <View style={[styles.iconBox, { backgroundColor: item.color + "18" }]}>
                      <SVGIcon name={item.icon} size={28} color={item.color} />
                    </View>
                    <View style={[styles.tagPill, { backgroundColor: item.color + "15" }]}>
                      <Text style={[styles.tagText, { color: item.color }]}>{item.tag}</Text>
                    </View>
                  </View>

                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardSubtitle}>{item.subtitle}</Text>

                  <View style={styles.cardFooter}>
                    <Text style={[styles.cardFooterText, { color: item.color }]}>Manage Category</Text>
                    <SVGIcon name="arrow-forward" size={14} color={item.color} />
                  </View>
                </TouchableOpacity>
              </Animatable.View>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    </TierProtectedRoute>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: VIBE.bg },
  header: {
    backgroundColor: "#fff",
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    ...SHADOWS.medium,
  },
  headerTop: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "ios" ? 10 : 15,
    paddingBottom: 22,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  navBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  headerIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
    ...Platform.select({
      web: { cursor: "pointer" } as any,
      default: {},
    }),
  },
  titleCenter: { alignItems: "center" },
  headerTitle: { fontSize: 21, fontWeight: "900", color: "#fff" },
  headerSub: {
    fontSize: 9,
    fontWeight: "800",
    color: "rgba(255,255,255,0.8)",
    letterSpacing: 2,
    marginTop: 2,
  },
  summaryBanner: {
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  summaryBannerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  summaryIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.25)",
    justifyContent: "center",
    alignItems: "center",
  },
  summaryBannerTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#fff",
  },
  summaryBannerSub: {
    fontSize: 10,
    fontWeight: "600",
    color: "rgba(255,255,255,0.85)",
    marginTop: 2,
    lineHeight: 14,
  },
  categoryCountBadge: {
    backgroundColor: "#fff",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  categoryCountText: {
    fontSize: 9,
    fontWeight: "900",
    color: VIBE.text,
    letterSpacing: 1,
  },
  scrollContent: { padding: 20 },
  sectionHeader: { marginBottom: 15 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "900",
    color: VIBE.muted,
    letterSpacing: 1.5,
  },
  sectionSub: {
    fontSize: 12,
    fontWeight: "600",
    color: VIBE.text,
    marginTop: 2,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 15,
  },
  cardWrapper: { marginBottom: 5 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 24,
    padding: 18,
    justifyContent: "space-between",
    ...SHADOWS.medium,
    borderWidth: 1.5,
    minHeight: 175,
    ...Platform.select({
      web: { cursor: "pointer" } as any,
      default: {},
    }),
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  tagPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tagText: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: VIBE.text,
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 11,
    fontWeight: "600",
    color: VIBE.muted,
    lineHeight: 15,
    marginBottom: 15,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: VIBE.border,
  },
  cardFooterText: {
    fontSize: 11,
    fontWeight: "800",
  },
});
