import { LinearGradient } from "expo-linear-gradient";
import { Slot, useRouter } from "expo-router";
import { signOut } from "firebase/auth";
import { useEffect } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRef } from "react";
import SVGIcon from "../../components/SVGIcon";
import { SCHOOL_CONFIG } from "../../constants/Config";
import { COLORS, SHADOWS } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { auth } from "../../firebaseConfig";
import { isAdminUser, isTeacherUser, isParentUser } from "../../utils/authUnify";

export default function DashboardLayout() {
  const { appUser, loading } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isNavigating = useRef(false);

  const primary = SCHOOL_CONFIG.primaryColor || COLORS.primary || "#2e86de";
  const secondary = SCHOOL_CONFIG.secondaryColor || primary;

  const isSyncing = loading || (!!auth.currentUser && !appUser);
  const isWeb = Platform.OS === "web";

  useEffect(() => {
    if (isSyncing) return;

    if (!appUser) {
      router.replace("/");
      return;
    }

    const isAuthorized = isAdminUser(appUser);

    if (!isAuthorized) {
      console.log(`[AdminLayout] Unauthorized user: role=${appUser.role}, adminRole=${appUser.adminRole}`);
      router.replace("/");
    }
  }, [appUser, isSyncing]);

  const performLogout = async () => {
    try {
      await signOut(auth);

      if (isWeb) {
        localStorage.clear();
        sessionStorage.clear();
      }

      router.replace("/");
    } catch (error) {
      if (!isWeb) {
        Alert.alert("Error", "Failed to log out.");
      }
    }
  };

  const handleLogout = () => {
    if (isWeb) {
      if (window.confirm("Are you sure you want to log out?")) {
        performLogout();
      }
    } else {
      Alert.alert("Logout", "Are you sure you want to log out?", [
        { text: "Cancel", style: "cancel" },
        { text: "Log Out", style: "destructive", onPress: performLogout },
      ]);
    }
  };

  const switchToTeacher = () => {
    if (isNavigating.current) return;
    isNavigating.current = true;
    router.replace("/teacher-dashboard");
  };

  const handleBack = () => {
    if (isNavigating.current) return;
    isNavigating.current = true;
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/admin-dashboard");
    }
    setTimeout(() => { isNavigating.current = false; }, 500);
  };

  // 🔵 LOADING SCREEN
  if (isSyncing) {
    return (
      <View style={[styles.centered, { backgroundColor: primary }]}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={styles.loadingText}>Synchronizing Admin Portal...</Text>
      </View>
    );
  }

  if (!appUser) return null;

  const isAuthorized = isAdminUser(appUser);

  if (!isAuthorized) {
    return null;
  }

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <LinearGradient
        colors={[primary, secondary]}
        style={[styles.headerGradient, { backgroundColor: primary, paddingTop: insets.top + 10 }]}
      >
        <View style={styles.header}>
          <View style={styles.schoolInfo}>
            <View style={{ flex: 1 }}>
              <Text style={styles.schoolName} numberOfLines={1}>
                {SCHOOL_CONFIG.fullName}
              </Text>
              <Text style={styles.adminTag}>{appUser.adminRole} Portal</Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            {(isTeacherUser(appUser) || isAdminUser(appUser)) && (
              <TouchableOpacity onPress={switchToTeacher} style={styles.actionBtn}>
                <SVGIcon name="people" size={18} color="#fff" />
                <Text style={styles.btnText}>TEACHER VIEW</Text>
              </TouchableOpacity>
            )}

            {isParentUser(appUser) && (
              <TouchableOpacity
                onPress={() => {
                  if (isNavigating.current) return;
                  isNavigating.current = true;
                  router.replace("/parent-dashboard");
                }}
                style={styles.actionBtn}
              >
                <SVGIcon name="home" size={18} color="#fff" />
                <Text style={styles.btnText}>PARENT VIEW</Text>
              </TouchableOpacity>
            )}

            {isWeb && (
              <TouchableOpacity onPress={handleBack} style={styles.actionBtn}>
                <SVGIcon name="arrow-back" size={18} color="#fff" />
                <Text style={styles.btnText}>BACK</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              onPress={handleLogout}
              style={[styles.actionBtn, styles.exitBtn]}
            >
              <SVGIcon name="log-out-outline" size={18} color="#fff" />
              <Text style={styles.btnText}>{isWeb ? "EXIT" : "LOGOUT"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>

      {/* CONTENT */}
      <View style={styles.content}>
        <Slot />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: "100%",
    minHeight: "100%", // ✅ FIXED (removed 100vh)
    backgroundColor: "#F8FAFC",
  },

  headerGradient: {
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    ...SHADOWS.medium,
    zIndex: 10,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 15,
  },

  schoolInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 10,
  },

  schoolName: {
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.5,
    color: "#fff",
  },

  adminTag: {
    fontSize: 9,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    color: "rgba(255,255,255,0.8)",
  },

  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    columnGap: 8, // safer than gap
  },

  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    columnGap: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },

  exitBtn: {
    backgroundColor: "rgba(255,255,255,0.2)",
    borderColor: "rgba(255,255,255,0.25)",
  },

  btnText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#fff",
  },

  content: {
    flex: 1,
    overflow: "hidden", // ✅ prevents weird scroll bleed on Safari
  },

  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  loadingText: {
    marginTop: 15,
    fontSize: 14,
    fontWeight: "500",
    color: "#fff",
  },
});
