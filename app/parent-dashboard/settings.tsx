import { useRouter } from "expo-router";
import { deleteUser, signOut } from "firebase/auth";
import {
  arrayUnion,
  collection,
  doc,
  documentId,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as Animatable from "react-native-animatable";

import SVGIcon from "../../components/SVGIcon";
import { COLORS, SHADOWS } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { useTheme } from "../../contexts/ThemeContext";
import { useToast } from "../../contexts/ToastContext";
import { auth, db, functions } from "../../firebaseConfig";

export default function ParentSettingsScreen() {
  const { theme } = useTheme();
  const { appUser } = useAuth();
  const { showToast } = useToast();
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [linkLoading, setLinkLoading] = useState(false);
  const [linkCode, setLinkCode] = useState("");
  const router = useRouter();

  // Children management & reset code state
  const [childrenList, setChildrenList] = useState<any[]>([]);
  const [loadingChildren, setLoadingChildren] = useState(false);
  const [generatingCodeUid, setGeneratingCodeUid] = useState<string | null>(null);

  // Modal State for setting student password
  const [resetModalVisible, setResetModalVisible] = useState(false);
  const [resettingChild, setResettingChild] = useState<any | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resettingPassword, setResettingPassword] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const fetchChildren = async () => {
      const ids = appUser?.childrenIds || [];
      if (ids.length === 0) {
        setChildrenList([]);
        setLoadingChildren(false);
        return;
      }
      try {
        setLoadingChildren(true);
        const q = query(
          collection(db, "users"),
          where(documentId(), "in", ids.slice(0, 30))
        );
        const snap = await getDocs(q);
        if (isMounted) {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setChildrenList(list);
        }
      } catch (err) {
        console.warn("Error fetching children in settings:", err);
      } finally {
        if (isMounted) setLoadingChildren(false);
      }
    };
    fetchChildren();
    return () => {
      isMounted = false;
    };
  }, [appUser?.childrenIds?.join(",")]);

  const handleLinkStudent = async () => {
    if (!linkCode.trim()) {
      return showToast({ message: "Please enter a student link code.", type: "error" });
    }

    if (!appUser) return;

    try {
      setLinkLoading(true);
      const code = linkCode.trim().toUpperCase();

      const studentsRef = collection(db, "users");
      const q = query(
        studentsRef,
        where("role", "==", "student"),
        where("parentLinkCode", "==", code),
        where("status", "in", ["active", "pending_activation"])
      );
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        showToast({ message: "No student found with this link code.", type: "error" });
        return;
      }

      const studentDoc = querySnapshot.docs[0];
      const studentData = studentDoc.data() as any;
      const studentId = studentDoc.id;

      if (appUser.childrenIds?.includes(studentId)) {
        showToast({ message: "You are already linked to this student.", type: "info" });
        return;
      }

      const currentParents = studentData.parentUids || [];
      if (currentParents.length >= 2) {
        showToast({ message: "This student already has 2 parents linked.", type: "error" });
        return;
      }

      const batch = writeBatch(db);

      batch.update(doc(db, "users", appUser.uid), {
        childrenIds: arrayUnion(studentId),
        childrenClassIds: arrayUnion(studentData.classId),
      });

      batch.update(doc(db, "users", studentId), {
        parentUids: arrayUnion(appUser.uid),
      });

      await batch.commit();

      showToast({
        message: `Successfully linked to ${studentData.profile?.firstName || "student"}.`,
        type: "success",
      });
      setLinkCode("");
    } catch (error: any) {
      console.error(error);
      showToast({ message: error.message, type: "error" });
    } finally {
      setLinkLoading(false);
    }
  };

  const handleGenerateResetCode = async (child: any) => {
    if (!child || !child.id) return;
    try {
      setGeneratingCodeUid(child.id);
      const newCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      await updateDoc(doc(db, "users", child.id), {
        secretCode: newCode,
        tempPassword: newCode,
        resetPassword: newCode,
        resetPasswordPending: false,
        updatedAt: serverTimestamp(),
      });
      setChildrenList((prev) =>
        prev.map((c) =>
          c.id === child.id
            ? { ...c, secretCode: newCode, tempPassword: newCode, resetPassword: newCode }
            : c
        )
      );
      showToast({
        message: `New reset code generated for ${child.profile?.firstName || "student"}: '${newCode}'`,
        type: "success",
      });
    } catch (err: any) {
      console.error("Failed to generate reset code:", err);
      showToast({ message: err.message || "Failed to generate reset code.", type: "error" });
    } finally {
      setGeneratingCodeUid(null);
    }
  };

  const handleDirectResetPassword = async () => {
    if (!resettingChild || !resettingChild.id) return;
    if (!newPassword.trim() || !confirmPassword.trim()) {
      showToast({ message: "Please fill in all password fields.", type: "error" });
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast({ message: "Passwords do not match.", type: "error" });
      return;
    }
    if (newPassword.length < 6) {
      showToast({ message: "Password must be at least 6 characters.", type: "error" });
      return;
    }

    try {
      setResettingPassword(true);
      const cleanPass = newPassword.trim();

      // Update in Firebase Auth via Cloud Function
      try {
        const updatePasswordFn = httpsCallable(functions, "updateUserPassword");
        await updatePasswordFn({ uid: resettingChild.id, newPassword: cleanPass });
      } catch (cfErr: any) {
        console.warn("Cloud function password update error:", cfErr);
      }

      // Update Firestore document as well
      await updateDoc(doc(db, "users", resettingChild.id), {
        secretCode: cleanPass.toUpperCase(),
        tempPassword: cleanPass,
        resetPassword: cleanPass,
        resetPasswordPending: false,
        updatedAt: serverTimestamp(),
      });

      setChildrenList((prev) =>
        prev.map((c) =>
          c.id === resettingChild.id
            ? { ...c, secretCode: cleanPass.toUpperCase(), tempPassword: cleanPass, resetPassword: cleanPass }
            : c
        )
      );

      showToast({
        message: `Password updated for ${resettingChild.profile?.firstName || "student"}!`,
        type: "success",
      });
      setResetModalVisible(false);
      setResettingChild(null);
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      console.error("Failed to reset child password:", err);
      showToast({ message: err.message || "Failed to reset password.", type: "error" });
    } finally {
      setResettingPassword(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          try {
            setLogoutLoading(true);
            await signOut(auth);
            router.replace("/");
          } catch (error: any) {
            showToast({ message: error.message, type: "error" });
          } finally {
            setLogoutLoading(false);
          }
        },
      },
    ]);
  };

  const handleDeleteAccount = async () => {
    Alert.alert(
      "Delete Account",
      "Are you sure you want to delete your account? This action is irreversible and will remove your access to student records.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              setDeleteLoading(true);
              const user = auth.currentUser;
              if (user) {
                await deleteUser(user);
                showToast({ message: "Your account has been removed successfully.", type: "success" });
                router.replace("/");
              }
            } catch (error: any) {
              showToast({ message: error.message, type: "error" });
            } finally {
              setDeleteLoading(false);
            }
          },
        },
      ]
    );
  };

  const settingsOptions = [
    {
      title: "Profile Management",
      items: [
        {
          label: "Edit Personal Info",
          icon: "person",
          color: "#6366f1",
          onPress: () => router.push("/parent-dashboard/profile-edit"),
        },
      ],
    },
    {
      title: "Account Security",
      items: [
        {
          label: "Log Out of App",
          icon: "log-out",
          color: COLORS.primary,
          onPress: handleLogout,
          loading: logoutLoading,
        },
        {
          label: "Delete Parent Account",
          icon: "trash",
          color: "#ef4444",
          onPress: handleDeleteAccount,
          loading: deleteLoading,
        },
      ],
    },
  ];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: "#F8FAFC" }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerSection}>
        <Text style={[styles.header, { color: COLORS.primary }]}>
          Parental Settings
        </Text>
        <Text style={styles.subHeader}>
          Manage your account and student connections
        </Text>
      </View>

      {/* Profile Summary Card */}
      {appUser && (
        <View style={styles.profileSummary}>
          <View style={styles.profileInfo}>
            <View style={styles.summaryAvatar}>
              {appUser.profile?.profileImage ? (
                <Image
                  source={{ uri: appUser.profile.profileImage }}
                  style={styles.sumImg}
                />
              ) : (
                <Text style={styles.sumText}>
                  {appUser.profile?.firstName?.[0] || "P"}
                </Text>
              )}
            </View>
            <View>
              <Text style={styles.sumName}>
                {appUser.profile?.firstName} {appUser.profile?.lastName}
              </Text>
              <Text style={styles.sumEmail}>
                {appUser.profile?.email || "No email"}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Link Student Section */}
      <Animatable.View
        animation="fadeInUp"
        duration={600}
        style={styles.section}
      >
        <Text style={styles.sectionTitle}>Student Connection</Text>
        <View style={styles.card}>
          <View style={{ padding: 16 }}>
            <Text style={styles.cardTitle}>Link New Student</Text>
            <Text style={styles.cardSubtitle}>
              Enter the unique 6-digit code from your child's dashboard
            </Text>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="E.G. AB12CD"
                value={linkCode}
                onChangeText={setLinkCode}
                autoCapitalize="characters"
                maxLength={6}
                placeholderTextColor="#94A3B8"
              />
              <TouchableOpacity
                style={[styles.linkBtn, { backgroundColor: COLORS.primary }]}
                onPress={handleLinkStudent}
                disabled={linkLoading}
              >
                {linkLoading ? (
                  <ActivityIndicator color={COLORS.white} size="small" />
                ) : (
                  <SVGIcon name="link" size={20} color={COLORS.white} />
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Animatable.View>

      {/* Linked Children Security & Reset Code Section */}
      <Animatable.View
        animation="fadeInUp"
        duration={600}
        delay={100}
        style={styles.section}
      >
        <Text style={styles.sectionTitle}>Child Password & Security</Text>
        <View style={styles.card}>
          <View style={{ padding: 16 }}>
            <Text style={styles.cardTitle}>Student Password Management</Text>
            <Text style={styles.cardSubtitle}>
              Generate a 6-digit PIN or set a custom password for your children
            </Text>

            {loadingChildren ? (
              <ActivityIndicator color={COLORS.primary} size="small" style={{ marginVertical: 12 }} />
            ) : childrenList.length === 0 ? (
              <Text style={{ fontSize: 13, color: "#94A3B8", fontStyle: "italic", marginVertical: 8 }}>
                No linked children found. Use "Link New Student" above to link a child.
              </Text>
            ) : (
              childrenList.map((child, idx) => {
                const childName = `${child.profile?.firstName || ""} ${child.profile?.lastName || ""}`.trim() || child.username || "Student";
                const activeCode = child.secretCode || child.tempPassword || child.resetPassword;
                const isGenerating = generatingCodeUid === child.id;

                return (
                  <View
                    key={child.id}
                    style={[
                      styles.childCard,
                      idx < childrenList.length - 1 && { borderBottomWidth: 1, borderBottomColor: "#F1F5F9" },
                    ]}
                  >
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={styles.childName}>{childName}</Text>
                      <Text style={styles.childClass}>
                        {child.className || child.classId ? `Class: ${child.className || child.classId}` : `ID: ${child.username || child.id.substring(0, 8)}`}
                      </Text>
                      {activeCode ? (
                        <View style={styles.codeBadge}>
                          <Text style={styles.codeLabel}>RESET CODE: </Text>
                          <Text style={styles.codeText}>{activeCode}</Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={{ gap: 6, alignItems: "flex-end" }}>
                      <TouchableOpacity
                        style={styles.actionBtnSecondary}
                        onPress={() => handleGenerateResetCode(child)}
                        disabled={isGenerating}
                      >
                        {isGenerating ? (
                          <ActivityIndicator size="small" color={COLORS.primary} />
                        ) : (
                          <>
                            <SVGIcon name="key" size={14} color={COLORS.primary} />
                            <Text style={styles.actionBtnTextSecondary}>Generate Code</Text>
                          </>
                        )}
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.actionBtnPrimary, { backgroundColor: COLORS.primary }]}
                        onPress={() => {
                          setResettingChild(child);
                          setNewPassword("");
                          setConfirmPassword("");
                          setResetModalVisible(true);
                        }}
                      >
                        <SVGIcon name="lock-closed" size={14} color="#FFF" />
                        <Text style={styles.actionBtnTextPrimary}>Set Password</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </View>
      </Animatable.View>

      {/* Menu Options */}
      {settingsOptions.map((section, idx) => (
        <Animatable.View
          key={section.title}
          animation="fadeInUp"
          duration={600}
          delay={(idx + 2) * 100}
          style={styles.section}
        >
          <Text style={styles.sectionTitle}>{section.title}</Text>
          <View style={styles.menuCard}>
            {section.items.map((item: any, i: number) => (
              <TouchableOpacity
                key={item.label}
                style={[
                  styles.itemRow,
                  i < section.items.length - 1 && styles.borderBottom,
                ]}
                onPress={item.onPress}
                disabled={!!item.loading}
              >
                <View
                  style={[
                    styles.iconBox,
                    { backgroundColor: item.color + "15" },
                  ]}
                >
                  <SVGIcon name={item.icon} size={20} color={item.color} />
                </View>
                <Text style={styles.itemLabel}>{item.label}</Text>
                {item.loading ? (
                  <ActivityIndicator size="small" color={item.color} />
                ) : (
                  <SVGIcon name="chevron-forward" size={18} color="#CBD5E1" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </Animatable.View>
      ))}

      <View style={{ height: 40 }} />

      {/* Modal for setting child password directly */}
      <Modal
        visible={resetModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setResetModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Set Student Password</Text>
            <Text style={styles.modalSub}>
              For {resettingChild?.profile?.firstName || "Student"}
            </Text>

            <TextInput
              style={styles.modalInput}
              placeholder="New Password (min 6 chars)"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              placeholderTextColor="#94A3B8"
            />

            <TextInput
              style={styles.modalInput}
              placeholder="Confirm Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              placeholderTextColor="#94A3B8"
            />

            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 15 }}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setResetModalVisible(false)}
                disabled={resettingPassword}
              >
                <Text style={{ color: "#64748B", fontWeight: "700" }}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalSubmitBtn, { backgroundColor: COLORS.primary }]}
                onPress={handleDirectResetPassword}
                disabled={resettingPassword}
              >
                {resettingPassword ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <Text style={{ color: "#FFF", fontWeight: "800" }}>Save Password</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerSection: {
    padding: 20,
    marginTop: 10,
  },
  header: {
    fontSize: 28,
    fontWeight: "900",
  },
  subHeader: {
    fontSize: 14,
    color: "#64748B",
    marginTop: 4,
  },
  profileSummary: {
    marginHorizontal: 20,
    padding: 20,
    backgroundColor: "#fff",
    borderRadius: 24,
    marginBottom: 25,
    ...SHADOWS.medium,
  },
  profileInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
  },
  summaryAvatar: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: COLORS.primary + "10",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  sumImg: { width: "100%", height: "100%" },
  sumText: { fontSize: 24, fontWeight: "900", color: COLORS.primary },
  sumName: { fontSize: 18, fontWeight: "800", color: "#1E293B" },
  sumEmail: { fontSize: 13, color: "#64748B", fontWeight: "600" },
  section: {
    paddingHorizontal: 20,
    marginBottom: 25,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "900",
    color: "#94A3B8",
    letterSpacing: 1.5,
    textTransform: "uppercase",
    marginBottom: 12,
    marginLeft: 5,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 24,
    ...SHADOWS.medium,
    overflow: "hidden",
  },
  menuCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    ...SHADOWS.medium,
    overflow: "hidden",
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: COLORS.primary,
    marginBottom: 5,
  },
  cardSubtitle: {
    fontSize: 13,
    color: "#64748B",
    marginBottom: 15,
    fontWeight: "600",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    borderRadius: 14,
    padding: 14,
    fontSize: 15,
    fontWeight: "600",
    color: "#1E293B",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  linkBtn: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    ...SHADOWS.small,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  borderBottom: {
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  itemLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: "#1E293B",
  },

  // Child Password Card styles
  childCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  childName: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1E293B",
  },
  childClass: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "600",
    marginTop: 2,
  },
  codeBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 6,
    alignSelf: "flex-start",
  },
  codeLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#1E40AF",
  },
  codeText: {
    fontSize: 12,
    fontWeight: "900",
    color: "#1D4ED8",
    letterSpacing: 1,
  },
  actionBtnSecondary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  actionBtnTextSecondary: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
  },
  actionBtnPrimary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  actionBtnTextPrimary: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFF",
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#FFF",
    borderRadius: 20,
    padding: 20,
    ...SHADOWS.medium,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E293B",
  },
  modalSub: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 2,
    marginBottom: 15,
  },
  modalInput: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: "#1E293B",
    marginBottom: 10,
  },
  modalCancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  modalSubmitBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
});
