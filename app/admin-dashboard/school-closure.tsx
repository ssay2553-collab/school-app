import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Switch,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SVGIcon from "../../components/SVGIcon";
import { useSchoolConfig } from "../../constants/Config";
import { useAuth } from "../../contexts/AuthContext";
import { useSchoolClosure } from "../../hooks/useSchoolClosure";
import { useTodaySchoolPickups } from "../../hooks/usePickupManager";
import { SHADOWS } from "../../constants/theme";

export default function SchoolClosureAdminScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { appUser } = useAuth();
  const config = useSchoolConfig();
  const { config: closureConfig, isSchoolClosed, loading, updateClosureConfig, broadcastClosureNotification } =
    useSchoolClosure();
  const { pickups, loading: pickupsLoading } = useTodaySchoolPickups(config.schoolId);

  const [openingTime, setOpeningTime] = useState("06:00");
  const [closingTime, setClosingTime] = useState("");
  const [isClosedToggle, setIsClosedToggle] = useState(false);
  const [closureNote, setClosureNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [broadcasting, setBroadcasting] = useState(false);

  const brandPrimary = config.brandPrimary || "#2e86de";
  const brandSecondary = config.brandSecondary || brandPrimary;

  useEffect(() => {
    if (closureConfig) {
      setOpeningTime(closureConfig.schoolOpenTime || "06:00");
      setClosingTime(closureConfig.schoolClosedTime || "");
      setIsClosedToggle(closureConfig.isClosed || false);
      setClosureNote(closureConfig.closureNote || "");
    }
  }, [closureConfig]);

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      await updateClosureConfig(
        {
          schoolOpenTime: openingTime.trim(),
          schoolClosedTime: closingTime.trim(),
          isClosed: isClosedToggle,
          closureNote: closureNote.trim(),
        },
        appUser?.uid
      );

      // Auto broadcast alert to parents if school is closed
      if (isClosedToggle || isSchoolClosed) {
        const senderName = appUser?.fullName || appUser?.displayName || "School Administration";
        await broadcastClosureNotification(
          config.schoolId,
          appUser?.uid || "admin",
          senderName
        );
        Alert.alert("Saved & Alerted", "School hours saved and auto-alert sent to all parents!");
      } else {
        Alert.alert("Success", "School opening/closing hours saved successfully.");
      }
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "Failed to update closure settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleBroadcastNotification = () => {
    Alert.alert(
      "Broadcast Notification",
      "Are you sure you want to send a notification to all parents that school is closed?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Broadcast Now",
          onPress: async () => {
            setBroadcasting(true);
            try {
              const senderName =
                appUser?.fullName || appUser?.displayName || "School Administration";
              await broadcastClosureNotification(
                config.schoolId,
                appUser?.uid || "admin",
                senderName
              );
              Alert.alert("Sent", "Closure notifications broadcast to all parents!");
            } catch (err) {
              console.error(err);
              Alert.alert("Error", "Failed to broadcast notifications.");
            } finally {
              setBroadcasting(false);
            }
          },
        },
      ]
    );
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
          <Text style={styles.headerTitle}>SCHOOL CLOSURE & PICKUPS</Text>
          <Text style={styles.headerSubtitle}>Manage Closing Hours & Monitor Verification Codes</Text>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.content}>
        {/* CURRENT STATUS CARD */}
        <View style={[styles.statusCard, isSchoolClosed ? styles.statusCardClosed : styles.statusCardOpen]}>
          <View style={styles.statusHeader}>
            <SVGIcon
              name={isSchoolClosed ? "lock-closed" : "lock-open"}
              size={24}
              color={isSchoolClosed ? "#DC2626" : "#059669"}
            />
            <Text style={[styles.statusTitle, { color: isSchoolClosed ? "#DC2626" : "#059669" }]}>
              {isSchoolClosed ? "SCHOOL IS CURRENTLY CLOSED" : "SCHOOL IS CURRENTLY OPEN"}
            </Text>
          </View>
          <Text style={styles.statusDesc}>
            {isSchoolClosed
              ? "School is currently closed. Parents can generate 6-digit pickup verification codes."
              : closingTime
              ? `School Hours: Open at ${openingTime} AM | Closed at ${closingTime}.`
              : `School Hours: Open at ${openingTime} AM | Closing time not set yet. Please configure below.`}
          </Text>
        </View>

        {/* SETTINGS FORM */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>⚙️ HOURS & CLOSURE CONFIGURATION</Text>

          <Text style={styles.fieldLabel}>Daily School Open Time (24-Hour format, HH:mm):</Text>
          <TextInput
            style={styles.timeInput}
            value={openingTime}
            onChangeText={setOpeningTime}
            placeholder="06:00"
          />

          <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Daily School Closed Time (24-Hour format, HH:mm):</Text>
          <TextInput
            style={styles.timeInput}
            value={closingTime}
            onChangeText={setClosingTime}
            placeholder="15:30"
          />

          <View style={styles.presetRow}>
            {["14:30", "15:00", "15:30", "16:00", "16:30"].map((t) => (
              <TouchableOpacity
                key={t}
                style={[styles.presetChip, closingTime === t && { backgroundColor: brandPrimary }]}
                onPress={() => setClosingTime(t)}
              >
                <Text style={[styles.presetText, closingTime === t && { color: "#fff" }]}>
                  {t}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleTitle}>Manual School Closed Override</Text>
              <Text style={styles.toggleSubtitle}>Turn ON to immediately mark school closed now.</Text>
            </View>
            <Switch
              value={isClosedToggle}
              onValueChange={setIsClosedToggle}
              trackColor={{ false: "#CBD5E1", true: "#93C5FD" }}
              thumbColor={isClosedToggle ? brandPrimary : "#94A3B8"}
            />
          </View>

          <Text style={styles.fieldLabel}>Optional Closure Announcement / Note:</Text>
          <TextInput
            style={styles.noteInput}
            value={closureNote}
            onChangeText={setClosureNote}
            placeholder="E.g. Early dismissal due to staff training"
            multiline
          />

          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: brandPrimary }]}
            onPress={handleSaveSettings}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.actionBtnText}>SAVE CLOSURE CONFIG</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* BROADCAST & VERIFY ACTIONS */}
        <View style={styles.actionGrid}>
          <TouchableOpacity
            style={[styles.gridCard, { backgroundColor: "#8B5CF6" }]}
            onPress={handleBroadcastNotification}
            disabled={broadcasting}
          >
            {broadcasting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <SVGIcon name="notifications" size={24} color="#fff" />
                <Text style={styles.gridCardTitle}>NOTIFY PARENTS NOW</Text>
                <Text style={styles.gridCardSub}>Send closure push alert</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.gridCard, { backgroundColor: "#10B981" }]}
            onPress={() => router.push("/shared/pickup-verification")}
          >
            <SVGIcon name="key" size={24} color="#fff" />
            <Text style={styles.gridCardTitle}>KEY IN PICKUP CODE</Text>
            <Text style={styles.gridCardSub}>Verify 6-digit code</Text>
          </TouchableOpacity>
        </View>

        {/* TODAY'S PICKUPS MONITOR */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>📋 TODAY'S PICKUP SESSIONS</Text>
          {pickupsLoading ? (
            <ActivityIndicator color={brandPrimary} style={{ marginVertical: 20 }} />
          ) : pickups.length === 0 ? (
            <Text style={styles.emptyText}>No pickup requests generated today yet.</Text>
          ) : (
            pickups.map((p) => (
              <View key={p.id} style={styles.pickupCard}>
                <View style={styles.pickupHeader}>
                  <Text style={styles.codeBadge}>CODE: {p.code}</Text>
                  <View
                    style={[
                      styles.statusPill,
                      p.status === "ACTIVE" ? styles.pillActive : styles.pillCompleted,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        p.status === "ACTIVE" ? styles.pillActiveText : styles.pillCompletedText,
                      ]}
                    >
                      {p.status}
                    </Text>
                  </View>
                </View>

                <Text style={styles.pickupDetail}>
                  👤 <Text style={{ fontWeight: "800" }}>Collector:</Text> {p.collectorName}
                </Text>
                <Text style={styles.pickupDetail}>
                  👨‍👩‍👧 <Text style={{ fontWeight: "800" }}>Parent:</Text> {p.parentName} ({p.parentPhone || "No Phone"})
                </Text>
                <Text style={styles.pickupDetail}>
                  🧒 <Text style={{ fontWeight: "800" }}>Children:</Text>{" "}
                  {p.students.map((s) => s.name).join(", ")}
                </Text>
                {p.verifiedBy ? (
                  <Text style={styles.verifiedByText}>
                    ✅ Verified by {p.verifiedBy.name} ({p.verifiedBy.role})
                  </Text>
                ) : null}
              </View>
            ))
          )}
        </View>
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
  statusCard: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    marginBottom: 20,
    ...SHADOWS.small,
  },
  statusCardOpen: {
    backgroundColor: "#ECFDF5",
    borderColor: "#A7F3D0",
  },
  statusCardClosed: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA",
  },
  statusHeader: {
    flexDirection: "row",
    alignItems: "center",
    columnGap: 8,
    marginBottom: 6,
  },
  statusTitle: {
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  statusDesc: {
    fontSize: 12,
    color: "#475569",
    lineHeight: 18,
  },
  sectionCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    ...SHADOWS.medium,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#1E293B",
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
    marginBottom: 6,
    marginTop: 10,
  },
  timeInput: {
    backgroundColor: "#F1F5F9",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  presetRow: {
    flexDirection: "row",
    columnGap: 8,
    marginTop: 10,
    flexWrap: "wrap",
    rowGap: 8,
  },
  presetChip: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  presetText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  toggleTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#1E293B",
  },
  toggleSubtitle: {
    fontSize: 11,
    color: "#64748B",
  },
  noteInput: {
    backgroundColor: "#F1F5F9",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
    color: "#0F172A",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    height: 70,
    textAlignVertical: "top",
  },
  actionBtn: {
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  actionBtnText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  actionGrid: {
    flexDirection: "row",
    columnGap: 12,
    marginBottom: 20,
  },
  gridCard: {
    flex: 1,
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
    ...SHADOWS.medium,
  },
  gridCardTitle: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "900",
    marginTop: 8,
    letterSpacing: 0.5,
  },
  gridCardSub: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 10,
    marginTop: 2,
  },
  emptyText: {
    fontSize: 13,
    color: "#94A3B8",
    textAlign: "center",
    marginVertical: 14,
  },
  pickupCard: {
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 10,
  },
  pickupHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  codeBadge: {
    fontSize: 15,
    fontWeight: "900",
    color: "#2563EB",
    letterSpacing: 1,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: "900",
  },
  pillActive: {
    backgroundColor: "#FEF3C7",
  },
  pillActiveText: {
    color: "#D97706",
    fontSize: 10,
    fontWeight: "900",
  },
  pillCompleted: {
    backgroundColor: "#D1FAE5",
  },
  pillCompletedText: {
    color: "#059669",
    fontSize: 10,
    fontWeight: "900",
  },
  pickupDetail: {
    fontSize: 12,
    color: "#334155",
    marginBottom: 4,
  },
  verifiedByText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#059669",
    marginTop: 4,
  },
});
