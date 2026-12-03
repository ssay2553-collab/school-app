import React, { useState, useEffect } from "react";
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
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { collection, query, where, documentId, getDocs } from "firebase/firestore";
import SVGIcon from "../../components/SVGIcon";
import { useSchoolConfig } from "../../constants/Config";
import { useAuth } from "../../contexts/AuthContext";
import { db } from "../../firebaseConfig";
import { usePickupManager, useActiveParentPickups } from "../../hooks/usePickupManager";
import { PickupStudent } from "../../types/pickup";
import { SHADOWS } from "../../constants/theme";
import { copyToClipboard } from "../../utils/copyToClipboard";

export default function ParentPickupRequestScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { appUser } = useAuth();
  const config = useSchoolConfig();
  const { createPickupRequest, cancelPickupRequest } = usePickupManager();
  const { activePickups, loading: activeLoading } = useActiveParentPickups(appUser?.uid);

  const [childrenList, setChildrenList] = useState<PickupStudent[]>([]);
  const [selectedChildIds, setSelectedChildIds] = useState<string[]>([]);
  const [collectorName, setCollectorName] = useState("");
  const [loadingChildren, setLoadingChildren] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const brandPrimary = config.brandPrimary || "#2e86de";
  const brandSecondary = config.brandSecondary || brandPrimary;

  useEffect(() => {
    let isMounted = true;
    const fetchChildren = async () => {
      if (!appUser?.childrenIds || appUser.childrenIds.length === 0) {
        setLoadingChildren(false);
        return;
      }

      try {
        const q = query(
          collection(db, "users"),
          where(documentId(), "in", appUser.childrenIds.slice(0, 30))
        );
        const snap = await getDocs(q);
        const list: PickupStudent[] = snap.docs.map((dDoc) => {
          const d = dDoc.data();
          const p = d.profile || {};
          const fName = p.firstName || d.firstName || "";
          const lName = p.lastName || d.lastName || "";
          const fullName = d.fullName || d.displayName || `${fName} ${lName}`.trim() || "Student";
          return {
            id: dDoc.id,
            name: fullName,
            className: d.classId || p.classId || "",
            photoURL: p.profileImage || p.photoURL || d.photoURL || d.profileImage || p.photoUrl || d.photoUrl || p.image || d.image,
          };
        });

        if (isMounted) {
          setChildrenList(list);
          // Default select all children
          setSelectedChildIds(list.map((c) => c.id));
          setLoadingChildren(false);
        }
      } catch (err) {
        console.error("Error fetching children for pickup:", err);
        if (isMounted) setLoadingChildren(false);
      }
    };

    fetchChildren();
    return () => {
      isMounted = false;
    };
  }, [appUser]);

  const toggleChildSelection = (childId: string) => {
    if (selectedChildIds.includes(childId)) {
      if (selectedChildIds.length === 1) {
        Alert.alert("Selection Required", "Please select at least one child for pickup.");
        return;
      }
      setSelectedChildIds(selectedChildIds.filter((id) => id !== childId));
    } else {
      setSelectedChildIds([...selectedChildIds, childId]);
    }
  };

  const handleGenerateCode = async () => {
    const cleanCollector = collectorName.trim();
    if (!cleanCollector) {
      Alert.alert("Collector Name Required", "Please enter the name of the person coming for your child.");
      return;
    }

    if (selectedChildIds.length === 0) {
      Alert.alert("Child Required", "Please select at least one child.");
      return;
    }

    const selectedStudents = childrenList.filter((c) => selectedChildIds.includes(c.id));
    const parentName =
      appUser?.fullName || appUser?.displayName || appUser?.profile?.firstName || "Parent";
    const parentPhone = appUser?.profile?.phone || "";

    setSubmitting(true);
    try {
      await createPickupRequest({
        schoolId: config.schoolId,
        parentUid: appUser?.uid || "",
        parentName,
        parentPhone,
        collectorName: cleanCollector,
        students: selectedStudents,
      });
      setCollectorName("");
      Alert.alert("Code Generated!", "Your 6-digit pickup code has been generated.");
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "Failed to generate pickup code. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelPickup = (pickupId: string) => {
    Alert.alert(
      "Cancel Pickup Code",
      "Are you sure you want to cancel this active pickup code?",
      [
        { text: "No", style: "cancel" },
        {
          text: "Yes, Cancel Code",
          style: "destructive",
          onPress: async () => {
            setCancelling(true);
            try {
              await cancelPickupRequest(pickupId);
            } catch (err) {
              console.error(err);
            } finally {
              setCancelling(false);
            }
          },
        },
      ]
    );
  };

  const activePickup = activePickups.length > 0 ? activePickups[0] : null;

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
          <Text style={styles.headerTitle}>CHILD PICKUP REQUEST</Text>
          <Text style={styles.headerSubtitle}>Generate 6-Digit Pickup Verification Code</Text>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.content}>
        {/* ACTIVE CODE DISPLAY CARD (IF EXISTS) */}
        {activePickup ? (
          <View style={styles.activeCodeCard}>
            <View style={styles.activeBadge}>
              <SVGIcon name="checkmark-circle" size={18} color="#059669" />
              <Text style={styles.activeBadgeText}>ACTIVE 6-DIGIT PICKUP CODE</Text>
            </View>

            <Text style={styles.codeInstruction}>
              Show this code to the class teacher or admin upon arrival:
            </Text>

            {/* DIGIT DISPLAY */}
            <View style={styles.codeDisplayRow}>
              {activePickup.code.split("").map((digit, idx) => (
                <View key={idx} style={styles.digitBox}>
                  <Text style={styles.digitText}>{digit}</Text>
                </View>
              ))}
            </View>

            <TouchableOpacity
              style={styles.copyBtn}
              onPress={() => copyToClipboard(activePickup.code)}
            >
              <SVGIcon name="copy-outline" size={16} color={brandPrimary} />
              <Text style={[styles.copyBtnText, { color: brandPrimary }]}>COPY CODE</Text>
            </TouchableOpacity>

            <View style={styles.detailsBlock}>
              <Text style={styles.detailLabel}>PERSON COMING FOR CHILD:</Text>
              <Text style={styles.collectorVal}>{activePickup.collectorName}</Text>

              <Text style={[styles.detailLabel, { marginTop: 10 }]}>STUDENT(S):</Text>
              {activePickup.students.map((st) => (
                <Text key={st.id} style={styles.studentVal}>
                  • {st.name} {st.className ? `(${st.className})` : ""}
                </Text>
              ))}
            </View>

            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => handleCancelPickup(activePickup.id)}
              disabled={cancelling}
            >
              {cancelling ? (
                <ActivityIndicator color="#DC2626" />
              ) : (
                <Text style={styles.cancelBtnText}>CANCEL PICKUP CODE</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : null}

        {/* GENERATE NEW CODE FORM */}
        <View style={styles.formCard}>
          <Text style={styles.cardTitle}>
            {activePickup ? "GENERATE ANOTHER PICKUP CODE" : "🔑 GENERATE PICKUP CODE"}
          </Text>
          <Text style={styles.cardSubtitle}>
            Specify who is coming for your child and select the child or children.
          </Text>

          {/* COLLECTOR NAME INPUT */}
          <Text style={styles.fieldLabel}>Person Coming for Child (Full Name / Relationship):</Text>
          <TextInput
            style={styles.input}
            value={collectorName}
            onChangeText={setCollectorName}
            placeholder="E.g. Uncle John, Driver Samuel, Self (Mother)"
          />

          {/* CHILD SELECTION LIST */}
          <Text style={styles.fieldLabel}>Select Child or Children:</Text>
          {loadingChildren ? (
            <ActivityIndicator color={brandPrimary} style={{ marginVertical: 10 }} />
          ) : childrenList.length === 0 ? (
            <Text style={styles.emptyText}>No linked children found under your account.</Text>
          ) : (
            childrenList.map((child) => {
              const isSelected = selectedChildIds.includes(child.id);
              return (
                <TouchableOpacity
                  key={child.id}
                  style={[styles.childOption, isSelected && styles.childOptionSelected]}
                  onPress={() => toggleChildSelection(child.id)}
                >
                  <View
                    style={[
                      styles.checkbox,
                      isSelected && { backgroundColor: brandPrimary, borderColor: brandPrimary },
                    ]}
                  >
                    {isSelected ? <SVGIcon name="checkmark" size={14} color="#fff" /> : null}
                  </View>

                  {child.photoURL ? (
                    <Image source={{ uri: child.photoURL }} style={styles.childAvatar} />
                  ) : (
                    <View style={styles.avatarPlaceholder}>
                      <Text style={styles.avatarInitials}>
                        {child.name ? child.name.charAt(0).toUpperCase() : "C"}
                      </Text>
                    </View>
                  )}

                  <View style={{ flex: 1 }}>
                    <Text style={styles.childName}>{child.name}</Text>
                    {child.className ? (
                      <Text style={styles.childClass}>Class: {child.className}</Text>
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            })
          )}

          <TouchableOpacity
            style={[styles.generateBtn, { backgroundColor: brandPrimary }]}
            onPress={handleGenerateCode}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.generateBtnText}>GENERATE 6-DIGIT CODE</Text>
            )}
          </TouchableOpacity>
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
  activeCodeCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    borderWidth: 2,
    borderColor: "#10B981",
    ...SHADOWS.medium,
    marginBottom: 20,
  },
  activeBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#D1FAE5",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    alignSelf: "flex-start",
    columnGap: 6,
    marginBottom: 10,
  },
  activeBadgeText: {
    color: "#065F46",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  codeInstruction: {
    fontSize: 12,
    color: "#64748B",
    marginBottom: 14,
  },
  codeDisplayRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  digitBox: {
    width: 44,
    height: 54,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
    borderWidth: 2,
    borderColor: "#2563EB",
    justifyContent: "center",
    alignItems: "center",
  },
  digitText: {
    fontSize: 24,
    fontWeight: "900",
    color: "#1E3A8A",
  },
  copyBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#F1F5F9",
    columnGap: 6,
    marginBottom: 16,
  },
  copyBtnText: {
    fontSize: 12,
    fontWeight: "800",
  },
  detailsBlock: {
    backgroundColor: "#F8FAFC",
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
  },
  detailLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#64748B",
    letterSpacing: 0.8,
  },
  collectorVal: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0F172A",
    marginTop: 2,
  },
  studentVal: {
    fontSize: 13,
    fontWeight: "700",
    color: "#334155",
    marginTop: 2,
  },
  cancelBtn: {
    alignItems: "center",
    paddingVertical: 10,
  },
  cancelBtnText: {
    color: "#DC2626",
    fontSize: 12,
    fontWeight: "800",
  },
  formCard: {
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
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    backgroundColor: "#F1F5F9",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: "#0F172A",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  emptyText: {
    fontSize: 12,
    color: "#94A3B8",
    marginVertical: 10,
  },
  childOption: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginTop: 8,
  },
  childOptionSelected: {
    borderColor: "#2563EB",
    backgroundColor: "#EFF6FF",
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#94A3B8",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  childAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 10,
  },
  avatarPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#CBD5E1",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  avatarInitials: {
    fontSize: 14,
    fontWeight: "800",
    color: "#475569",
  },
  childName: {
    fontSize: 14,
    fontWeight: "800",
    color: "#1E293B",
  },
  childClass: {
    fontSize: 11,
    color: "#64748B",
  },
  generateBtn: {
    marginTop: 20,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  generateBtnText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
});
