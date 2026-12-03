import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SVGIcon from "../../components/SVGIcon";
import { useSchoolConfig } from "../../constants/Config";
import { useAuth } from "../../contexts/AuthContext";
import { usePickupManager } from "../../hooks/usePickupManager";
import { PickupSession } from "../../types/pickup";
import { SHADOWS } from "../../constants/theme";

export default function PickupVerificationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { appUser } = useAuth();
  const config = useSchoolConfig();
  const { verifyPickupCode, confirmRelease } = usePickupManager();

  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pickupSession, setPickupSession] = useState<PickupSession | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const brandPrimary = config.brandPrimary || "#2e86de";
  const brandSecondary = config.brandSecondary || brandPrimary;

  const handleVerify = async () => {
    setErrorMessage("");
    setSuccessMessage("");
    setPickupSession(null);

    const cleanCode = code.trim();
    if (cleanCode.length !== 6) {
      setErrorMessage("Please enter a valid 6-digit code.");
      return;
    }

    setLoading(true);
    try {
      const session = await verifyPickupCode(cleanCode, config.schoolId);
      if (session) {
        setPickupSession(session);
      } else {
        setErrorMessage("❌ Invalid code or pickup session expired/already completed.");
      }
    } catch (err) {
      console.error("Verification error:", err);
      setErrorMessage("An error occurred while verifying the code.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmRelease = async () => {
    if (!pickupSession || !appUser) return;

    setConfirming(true);
    try {
      const verifierName =
        appUser.fullName || appUser.displayName || appUser.profile?.firstName || "Staff Member";
      await confirmRelease(
        pickupSession.id,
        appUser.uid,
        verifierName,
        appUser.role || "staff"
      );
      setSuccessMessage("✅ Student(s) verified & released successfully!");
      setPickupSession(null);
      setCode("");
    } catch (err) {
      console.error("Confirm release error:", err);
      Alert.alert("Error", "Failed to confirm pickup release. Please try again.");
    } finally {
      setConfirming(false);
    }
  };

  const handleCallParent = (phone?: string) => {
    if (!phone) {
      Alert.alert("No Phone Number", "Parent phone number is not available.");
      return;
    }
    Linking.openURL(`tel:${phone}`);
  };

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <LinearGradient
        colors={[brandPrimary, brandSecondary]}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <SVGIcon name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerTextContainer}>
          <Text style={styles.headerTitle}>PICKUP CODE VERIFICATION</Text>
          <Text style={styles.headerSubtitle}>Validate 6-Digit Student Pickup Code</Text>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.content}>
        {/* KEY-IN CARD */}
        <View style={styles.keyInCard}>
          <Text style={styles.cardTitle}>🔑 ENTER 6-DIGIT PICKUP CODE</Text>
          <Text style={styles.cardSubtitle}>
            Key in the code shown on the parent's phone to reveal collector details.
          </Text>

          <View style={styles.inputContainer}>
            <TextInput
              style={styles.codeInput}
              value={code}
              onChangeText={(text) => {
                setCode(text.replace(/[^0-9]/g, "").slice(0, 6));
                setErrorMessage("");
                setSuccessMessage("");
              }}
              placeholder="E.g. 849201"
              keyboardType="number-pad"
              maxLength={6}
              autoFocus
            />
          </View>

          {/* CODE DIGIT PREVIEW BOXES */}
          <View style={styles.digitPreviewRow}>
            {[0, 1, 2, 3, 4, 5].map((index) => {
              const char = code[index] || "";
              return (
                <View
                  key={index}
                  style={[
                    styles.digitBox,
                    char ? styles.digitBoxActive : null,
                  ]}
                >
                  <Text style={styles.digitText}>{char}</Text>
                </View>
              );
            })}
          </View>

          <TouchableOpacity
            style={[
              styles.verifyBtn,
              { backgroundColor: brandPrimary },
              code.length !== 6 && styles.btnDisabled,
            ]}
            onPress={handleVerify}
            disabled={code.length !== 6 || loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.verifyBtnText}>VERIFY PICKUP CODE</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* ERROR / SUCCESS MESSAGES */}
        {errorMessage ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : null}

        {successMessage ? (
          <View style={styles.successBox}>
            <Text style={styles.successText}>{successMessage}</Text>
          </View>
        ) : null}

        {/* VERIFIED SESSION DETAILS */}
        {pickupSession ? (
          <View style={styles.resultCard}>
            <View style={styles.matchBadge}>
              <SVGIcon name="checkmark-circle" size={20} color="#10B981" />
              <Text style={styles.matchBadgeText}>ACTIVE MATCHED PICKUP</Text>
            </View>

            {/* COLLECTOR INFO */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>PERSON COMING FOR CHILD:</Text>
              <Text style={styles.collectorName}>{pickupSession.collectorName}</Text>
            </View>

            {/* CHILDREN INFO */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>
                STUDENT(S) TO RELEASE ({pickupSession.students.length}):
              </Text>
              {pickupSession.students.map((st) => (
                <View key={st.id} style={styles.studentRow}>
                  {st.photoURL ? (
                    <Image source={{ uri: st.photoURL }} style={styles.studentAvatar} />
                  ) : (
                    <View style={styles.avatarPlaceholder}>
                      <Text style={styles.avatarInitials}>
                        {st.name ? st.name.charAt(0).toUpperCase() : "S"}
                      </Text>
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.studentName}>{st.name}</Text>
                    {st.className ? (
                      <Text style={styles.studentClass}>Class: {st.className}</Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>

            {/* PARENT INFO */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>PARENT DETAILS:</Text>
              <Text style={styles.parentName}>{pickupSession.parentName}</Text>
              {pickupSession.parentPhone ? (
                <TouchableOpacity
                  style={styles.callRow}
                  onPress={() => handleCallParent(pickupSession.parentPhone)}
                >
                  <SVGIcon name="call" size={16} color={brandPrimary} />
                  <Text style={[styles.phoneText, { color: brandPrimary }]}>
                    {pickupSession.parentPhone} (Tap to call)
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {/* ACTION BUTTON */}
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={handleConfirmRelease}
              disabled={confirming}
            >
              {confirming ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <SVGIcon name="checkmark-done-circle" size={20} color="#fff" />
                  <Text style={styles.confirmBtnText}>CONFIRM & RELEASE STUDENT(S)</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  backBtn: {
    marginRight: 15,
    padding: 6,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.15)",
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitle: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 11,
    fontWeight: "500",
  },
  content: {
    padding: 20,
  },
  keyInCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    ...SHADOWS.medium,
    marginBottom: 20,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1E293B",
    marginBottom: 6,
  },
  cardSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginBottom: 20,
    lineHeight: 18,
  },
  inputContainer: {
    alignItems: "center",
    marginBottom: 15,
  },
  codeInput: {
    width: "100%",
    backgroundColor: "#F1F5F9",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 24,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: 8,
    color: "#0F172A",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  digitPreviewRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  digitBox: {
    width: 44,
    height: 52,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    backgroundColor: "#F8FAFC",
    justifyContent: "center",
    alignItems: "center",
  },
  digitBoxActive: {
    borderColor: "#2563EB",
    backgroundColor: "#EFF6FF",
  },
  digitText: {
    fontSize: 22,
    fontWeight: "900",
    color: "#1E293B",
  },
  verifyBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  btnDisabled: {
    opacity: 0.5,
  },
  verifyBtnText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  errorBox: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
  },
  errorText: {
    color: "#DC2626",
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },
  successBox: {
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
  },
  successText: {
    color: "#059669",
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
  },
  resultCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    borderWidth: 2,
    borderColor: "#10B981",
    ...SHADOWS.medium,
    marginBottom: 20,
  },
  matchBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#D1FAE5",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: "flex-start",
    marginBottom: 16,
    columnGap: 6,
  },
  matchBadgeText: {
    color: "#065F46",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  sectionBlock: {
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    paddingBottom: 12,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#64748B",
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  collectorName: {
    fontSize: 18,
    fontWeight: "900",
    color: "#0F172A",
  },
  studentRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    padding: 10,
    borderRadius: 10,
    marginTop: 6,
  },
  studentAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  avatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#E2E8F0",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  avatarInitials: {
    fontSize: 16,
    fontWeight: "800",
    color: "#475569",
  },
  studentName: {
    fontSize: 14,
    fontWeight: "800",
    color: "#1E293B",
  },
  studentClass: {
    fontSize: 12,
    color: "#64748B",
  },
  parentName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
  },
  callRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
    columnGap: 6,
  },
  phoneText: {
    fontSize: 13,
    fontWeight: "700",
  },
  confirmBtn: {
    backgroundColor: "#10B981",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    columnGap: 8,
    marginTop: 10,
  },
  confirmBtnText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
});
