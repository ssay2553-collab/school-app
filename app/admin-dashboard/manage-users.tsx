import { useIsFocused } from "@react-navigation/native";
import { Picker } from "@react-native-picker/picker";
import { useRouter } from "expo-router";
import {
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AssignmentModal } from "../../components/admin-dashboard/manage-users/AssignmentModal";
import { BulkActionBar } from "../../components/admin-dashboard/manage-users/BulkActionBar";
import { RoleSelector } from "../../components/admin-dashboard/manage-users/RoleSelector";
import { UserCard } from "../../components/admin-dashboard/manage-users/UserCard";
import { UserDetailModal } from "../../components/admin-dashboard/manage-users/UserDetailModal";
import { BulkStudentRegisterModal } from "../../components/shared/BulkStudentRegisterModal";
import SVGIcon from "../../components/SVGIcon";
import { COLORS, SHADOWS } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { useManageUsers } from "../../hooks/admin-dashboard/useManageUsers";
import { useAcademicConfig } from "../../hooks/useAcademicConfig";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { useEffect, useRef, useState } from "react";

export default function ManageUsers() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { appUser } = useAuth();
  const acadConfig = useAcademicConfig();
  const { showToast } = useToast();
  const isNavigating = useRef(false);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  const {
    selectedRole,
    setSelectedRole,
    selectedClassId,
    setSelectedClassId,
    searchQuery,
    setSearchQuery,
    showArchived,
    setShowArchived,
    selectedUserUids,
    setSelectedUserUids,
    users,
    loading,
    refreshing,
    allClasses,
    viewingUser,
    setViewingUser,
    linkedUsers,
    loadingLinks,
    assignmentModal,
    setAssignmentModal,
    updating,
    deletingUid,
    uploadingImage,
    editForm,
    setEditForm,
    upgradeForm,
    setUpgradeForm,
    customRoleText,
    setCustomRoleText,
    deptText,
    setDeptText,
    newsPermission,
    setNewsPermission,
    isTeacherOnDuty,
    setIsTeacherOnDuty,
    selectedSubjects,
    setSelectedSubjects,
    selectedClasses,
    setSelectedClasses,
    busLocations,
    isAddingNewBusLoc,
    setIsAddingNewBusLoc,
    newBusLocInput,
    setNewBusLocInput,
    tempPermissions,
    setTempPermissions,
    targetClassId,
    setTargetClassId,
    filteredUsers,
    isHighestClassView,
    toggleUserSelection,
    handleSelectAll,
    handleBulkImport,
    handleBulkUpdate,
    fetchLinkedUsers,
    handleUnlinkParent,
    handleUpdatePermissions,
    handleAssignRole,
    handleUpdateClasses,
    handleUpdateSubjects,
    handleAssignDeptHead,
    handleRemoveAssignedRole,
    handleAssignClassTeacher,
    handleToggleArchiveStatus,
    handleGraduateClass,
    handleDeleteUser,
    handleBulkDeleteUsers,
    handleBulkRestoreUsers,
    handleUpdateProfile,
    handleUpgradeStaff,
    handleRegenerateSignupCode,
    handleShareCode,
    handleUpdateEmail,
    handleSaveNewBusLocation,
    openPermissionModal,
    openEditProfile,
    handleUploadProfileImage,
    handleCopyAllCodes,
    clearServiceArrears,
    clearTermArrears,
    handleBulkClearArrears,
    handleRegenerateParentLinkCode,
    handleResetStudentPassword,
    isSuperAdmin,
    hasManageUsersAccess,
    handlePromoteRepeat,
    openPromoteRepeat,
    runFinanceCleanup,
    isFinanceCleaning,
    handleLinkStudentByCode,
    handleBulkRegisterStudents,
  } = useManageUsers({ appUser, acadConfig, showToast, router });

  const [pendingResetRequests, setPendingResetRequests] = useState<any[]>([]);
  const [bulkRegisterModalVisible, setBulkRegisterModalVisible] = useState(false);

  useEffect(() => {
    if (!appUser) return;
    try {
      const q = query(
        collection(db, "passwordResetRequests"),
        where("status", "==", "pending")
      );
      const unsub = onSnapshot(q, (snap) => {
        if (!isMounted.current) return;
        const reqs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setPendingResetRequests(reqs);
      });
      return () => unsub();
    } catch (err) {
      console.warn("Error subscribing to reset requests:", err);
    }
  }, [appUser]);

  if (!hasManageUsersAccess && appUser) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <SVGIcon name="lock-closed" size={80} color={COLORS.secondary} />
          <Text style={styles.errorTitle}>Access Denied</Text>
          <Text style={styles.errorSub}>
            You do not have the required permissions to access the User
            Management module.
          </Text>
          <TouchableOpacity
            style={styles.errorButton}
            onPress={() => router.replace("/admin-dashboard")}
          >
            <Text style={styles.errorButtonText}>Return to Dashboard</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const handleSafeBack = () => {
    if (isNavigating.current) return;
    isNavigating.current = true;
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/admin-dashboard");
    }
    setTimeout(() => { isNavigating.current = false; }, 500);
  };

  if (!selectedRole) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleSafeBack}
            style={styles.backButton}
          >
            <SVGIcon name="chevron-back" size={24} color="#1E293B" />
          </TouchableOpacity>
        </View>
        <RoleSelector onSelectRole={setSelectedRole} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <FlatList
          data={loading ? [] : filteredUsers}
          keyExtractor={(item, index) => item?.uid || index.toString()}
          ListHeaderComponent={
            <View>
              <View style={styles.header}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <TouchableOpacity
                    onPress={() => setSelectedRole(null)}
                    style={styles.backButton}
                  >
                    <SVGIcon name="chevron-back" size={24} color="#1E293B" />
                  </TouchableOpacity>
                  <View>
                    <Text style={styles.headerTitle}>
                      {selectedRole.charAt(0).toUpperCase() +
                        selectedRole.slice(1)}s
                    </Text>
                    <Text style={styles.headerSub}>
                      {showArchived ? "Archived Records" : "Active Directory"}
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: "row", gap: 10 }}>
                  <TouchableOpacity
                    style={[
                      styles.iconBtn,
                      {
                        width: "auto",
                        paddingHorizontal: 12,
                        flexDirection: "row",
                        gap: 8,
                      },
                    ]}
                    onPress={() => setShowArchived(!showArchived)}
                  >
                    <SVGIcon
                      name={showArchived ? "people" : "archive"}
                      size={20}
                      color={COLORS.primary}
                    />
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "800",
                        color: COLORS.primary,
                      }}
                    >
                      {showArchived ? "Active" : "Archive"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {pendingResetRequests.length > 0 && pendingResetRequests[0] && (
                <View style={styles.resetRequestBanner}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                    <View style={styles.resetIconBadge}>
                      <SVGIcon name="key" size={18} color="#fff" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.resetBannerTitle}>
                        🔑 {pendingResetRequests.length} Reset Request{pendingResetRequests.length > 1 ? "s" : ""}
                      </Text>
                      <Text style={styles.resetBannerSub} numberOfLines={1}>
                        {pendingResetRequests[0]?.studentName || pendingResetRequests[0]?.identifier || "Student"} requested password reset
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={styles.reviewResetBtn}
                    onPress={() => {
                      const targetReq = pendingResetRequests[0];
                      if (!targetReq) return;
                      const targetUser = users.find((u) => u.uid === targetReq.studentUid) || {
                        uid: targetReq.studentUid,
                        username: targetReq.identifier,
                        profile: { firstName: targetReq.studentName },
                        role: "student",
                      };
                      setViewingUser(targetUser as any);
                    }}
                  >
                    <Text style={styles.reviewResetText}>Review</Text>
                  </TouchableOpacity>
                </View>
              )}

              <View style={styles.searchContainer}>
                <View style={styles.searchBar}>
                  <SVGIcon name="search" size={20} color="#94A3B8" />
                  <TextInput
                    placeholder={`Search ${selectedRole}s...`}
                    style={styles.searchInput}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searchQuery.length > 0 && (
                    <TouchableOpacity
                      onPress={() => setSearchQuery("")}
                      style={{ padding: 6 }}
                    >
                      <SVGIcon name="close-circle" size={18} color="#94A3B8" />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {selectedRole === "student" && (
                <View style={styles.studentStatsBar}>
                  <View style={styles.statChip}>
                    <SVGIcon name="people" size={14} color={COLORS.primary} />
                    <Text style={styles.statChipText}>
                      {filteredUsers.length} {filteredUsers.length === 1 ? 'Student' : 'Students'}
                    </Text>
                  </View>
                  {selectedClassId !== "all" && (
                    <View style={[styles.statChip, { backgroundColor: '#F1F5F9' }]}>
                      <Text style={[styles.statChipText, { color: '#64748B' }]}>
                        Class: {allClasses.find(c => c.id === selectedClassId)?.name || 'Filtered'}
                      </Text>
                    </View>
                  )}
                </View>
              )}

              {selectedRole === "student" && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterRow}
                  style={{ backgroundColor: "#fff" }}
                >
                  <TouchableOpacity
                    style={[
                      styles.graduateBtn,
                      {
                        backgroundColor: COLORS.primary,
                        flexDirection: "row",
                        gap: 8,
                        paddingHorizontal: 16,
                      },
                    ]}
                    onPress={handleBulkImport}
                  >
                    <SVGIcon name="cloud-upload" size={18} color="#fff" />
                    <Text style={styles.graduateBtnText}>Bulk CSV</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.graduateBtn,
                      {
                        backgroundColor: "#10B981",
                        flexDirection: "row",
                        gap: 8,
                        paddingHorizontal: 16,
                      },
                    ]}
                    onPress={() => setBulkRegisterModalVisible(true)}
                  >
                    <SVGIcon name="person-add" size={18} color="#fff" />
                    <Text style={styles.graduateBtnText}>Bulk Register</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.graduateBtn,
                      {
                        backgroundColor: "#0284C7",
                        flexDirection: "row",
                        gap: 8,
                        paddingHorizontal: 16,
                      },
                    ]}
                    onPress={() => router.push("/admin-dashboard/student-id-cards")}
                  >
                    <SVGIcon name="card" size={18} color="#fff" />
                    <Text style={styles.graduateBtnText}>ID Cards</Text>
                  </TouchableOpacity>

                  <View style={[styles.pickerContainer, { width: 220, flexDirection: 'row', alignItems: 'center', backgroundColor: selectedClassId !== 'all' ? '#EEF2FF' : '#F8FAFC', borderColor: selectedClassId !== 'all' ? '#C7D2FE' : '#E2E8F0' }]}>
                    <SVGIcon name="filter-outline" size={16} color={selectedClassId !== 'all' ? COLORS.primary : "#64748B"} style={{ marginRight: 6, marginTop: 10 }} />
                    <View style={{ flex: 1, justifyContent: 'center' }}>
                      <Text style={[styles.miniLabel, selectedClassId !== 'all' && { color: COLORS.primary }]}>FILTER BY CLASS</Text>
                      <Picker
                        selectedValue={selectedClassId}
                        onValueChange={setSelectedClassId}
                        style={styles.picker}
                      >
                        <Picker.Item label="All Classes" value="all" />
                        {allClasses.map((c) => (
                          <Picker.Item key={c.id} label={c.name} value={c.id} />
                        ))}
                      </Picker>
                    </View>
                    <SVGIcon name="chevron-down" size={14} color="#94A3B8" style={{ marginTop: 10 }} />
                  </View>
                  {isHighestClassView && !showArchived && (
                    <TouchableOpacity
                      style={[
                        styles.graduateBtn,
                        {
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 8,
                          paddingHorizontal: 16,
                        },
                      ]}
                      onPress={handleGraduateClass}
                    >
                      <SVGIcon name="school" size={18} color="#fff" />
                      <Text style={styles.graduateBtnText}>Graduate Class</Text>
                    </TouchableOpacity>
                  )}
                  {!isHighestClassView &&
                    selectedClassId !== "all" &&
                    !showArchived && (
                      <TouchableOpacity
                        style={[
                          styles.graduateBtn,
                          {
                            backgroundColor: COLORS.secondary || "#c53b59",
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 8,
                            paddingHorizontal: 16,
                          },
                        ]}
                        onPress={() =>
                          setAssignmentModal({
                            type: "promote_repeat",
                            target: null,
                          })
                        }
                      >
                        <SVGIcon name="trending-up" size={18} color="#fff" />
                        <Text style={styles.graduateBtnText}>
                          Promote/Repeat Class
                        </Text>
                      </TouchableOpacity>
                    )}
                </ScrollView>
              )}

              {selectedRole === "student" && (
                <View style={styles.selectAllRow}>
                  <TouchableOpacity
                    style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
                    onPress={handleSelectAll}
                  >
                    <SVGIcon
                      name={
                        filteredUsers.length > 0 &&
                        filteredUsers.every((u) => selectedUserUids.has(u.uid))
                          ? "checkbox"
                          : "square-outline"
                      }
                      size={24}
                      color={COLORS.primary}
                    />
                    <Text style={styles.selectAllText}>Select All Visible</Text>
                  </TouchableOpacity>
                  {selectedUserUids.size > 0 && (
                    <TouchableOpacity onPress={handleCopyAllCodes}>
                      <Text
                        style={[styles.selectAllText, { color: COLORS.secondary }]}
                      >
                        Copy Codes
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
              <View style={{ height: 10 }} />
            </View>
          }
          renderItem={({ item }) => (
            <View style={{ paddingHorizontal: 20, paddingBottom: 12 }}>
              <UserCard
                user={item}
                isSelected={selectedUserUids.has(item.uid)}
                isSelectionActive={selectedUserUids.size > 0}
                allClasses={allClasses}
                onToggleSelection={toggleUserSelection}
                onPress={(u) => {
                  if (selectedUserUids.size > 0 && u.role === "student") {
                    toggleUserSelection(u.uid);
                  } else {
                    setViewingUser(u);
                    fetchLinkedUsers(u);
                  }
                }}
                onLongPress={(u) => {
                  if (u.role === "student" && !showArchived) {
                    toggleUserSelection(u.uid);
                  }
                }}
                onToggleArchive={handleToggleArchiveStatus}
              />
            </View>
          )}
          contentContainerStyle={styles.listContent}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
          removeClippedSubviews={Platform.OS === "android"}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => {}} />
          }
          ListEmptyComponent={
            loading ? (
              <View style={styles.loadingState}>
                <ActivityIndicator size="large" color={COLORS.primary} />
                <Text style={styles.loadingText}>Fetching directory...</Text>
              </View>
            ) : (
              <View style={styles.emptyState}>
                <SVGIcon name="people-outline" size={64} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>No {selectedRole}s Found</Text>
                <Text style={styles.emptySub}>
                  {searchQuery || selectedClassId !== "all"
                    ? "Try adjusting your search or class filter"
                    : "Get started by adding students or importing via CSV"}
                </Text>
                <View style={{ flexDirection: "row", gap: 12, marginTop: 20 }}>
                  {(searchQuery || selectedClassId !== "all") && (
                    <TouchableOpacity
                      style={styles.emptyActionBtnSecondary}
                      onPress={() => {
                        setSearchQuery("");
                        setSelectedClassId("all");
                      }}
                    >
                      <Text style={styles.emptyActionBtnSecondaryText}>Clear Filters</Text>
                    </TouchableOpacity>
                  )}
                  {selectedRole === "student" && (
                    <TouchableOpacity
                      style={styles.emptyActionBtnPrimary}
                      onPress={handleBulkImport}
                    >
                      <SVGIcon name="cloud-upload" size={18} color="#fff" />
                      <Text style={styles.emptyActionBtnPrimaryText}>Import CSV</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )
          }
        />

        <BulkActionBar
          selectedCount={selectedUserUids.size}
          onCancel={() => setSelectedUserUids(new Set())}
          onBulkUpdate={handleBulkUpdate}
          onClearArrears={handleBulkClearArrears}
          onPromoteRepeat={() => openPromoteRepeat(null)}
          onBulkDelete={handleBulkDeleteUsers}
          showArchived={showArchived}
          onBulkRestore={handleBulkRestoreUsers}
        />

        <UserDetailModal
          user={viewingUser}
          isVisible={isFocused && !!viewingUser}
          onClose={() => setViewingUser(null)}
          linkedUsers={linkedUsers}
          isSuperAdmin={isSuperAdmin}
          hasManageUsersAccess={hasManageUsersAccess}
          allClasses={allClasses}
          updating={updating}
          deletingUid={deletingUid}
          onEditProfile={openEditProfile}
          onOpenPermissions={openPermissionModal}
          onUpgradeStaff={(u) => {
            setViewingUser(null);
            setAssignmentModal({ type: "upgrade_staff", target: u });
          }}
          onModifyAuthority={(u) => {
            setViewingUser(null);
            setAssignmentModal({ type: "assign_as", target: u });
          }}
          onDeleteUser={handleDeleteUser}
          onUnlinkParent={handleUnlinkParent}
          onShareCode={handleShareCode}
          onRegenerateCode={handleRegenerateSignupCode}
          onRegenerateParentCode={handleRegenerateParentLinkCode}
          onResetPassword={handleResetStudentPassword}
          onClearArrears={clearServiceArrears}
          onClearTermArrears={clearTermArrears}
          onRemoveAssignedRole={handleRemoveAssignedRole}
          onPromoteRepeat={openPromoteRepeat}
          onToggleArchive={handleToggleArchiveStatus}
          onRunFinanceCleanup={(u) => runFinanceCleanup(u.uid)}
          isFinanceCleaning={isFinanceCleaning}
          onLinkStudentByCode={handleLinkStudentByCode}
          onViewAttendance={(u) => {
            if (isNavigating.current) return;
            isNavigating.current = true;
            router.push({
              pathname: "/admin-dashboard/student-attendance-details",
              params: {
                studentId: u.uid,
                studentName: `${u.profile?.firstName} ${u.profile?.lastName}`,
                classId: u.classId,
              },
            });
            setTimeout(() => { isNavigating.current = false; }, 500);
          }}
        />

        <AssignmentModal
          state={assignmentModal}
          onClose={() => setAssignmentModal({ type: "none", target: null })}
          onSetType={setAssignmentModal}
          allClasses={allClasses}
          updating={updating}
          uploadingImage={uploadingImage}
          handleUploadProfileImage={handleUploadProfileImage}
          newsPermission={newsPermission}
          setNewsPermission={setNewsPermission}
          isTeacherOnDuty={isTeacherOnDuty}
          setIsTeacherOnDuty={setIsTeacherOnDuty}
          handleAssignRole={handleAssignRole}
          tempPermissions={tempPermissions}
          setTempPermissions={setTempPermissions}
          handleUpdatePermissions={handleUpdatePermissions}
          selectedClasses={selectedClasses}
          setSelectedClasses={setSelectedClasses}
          handleUpdateClasses={handleUpdateClasses}
          selectedSubjects={selectedSubjects}
          setSelectedSubjects={setSelectedSubjects}
          handleUpdateSubjects={handleUpdateSubjects}
          handleAssignClassTeacher={handleAssignClassTeacher}
          deptText={deptText}
          setDeptText={setDeptText}
          handleAssignDeptHead={handleAssignDeptHead}
          customRoleText={customRoleText}
          setCustomRoleText={setCustomRoleText}
          editForm={editForm}
          setEditForm={setEditForm}
          handleUpdateProfile={handleUpdateProfile}
          handleUpdateEmail={handleUpdateEmail}
          upgradeForm={upgradeForm}
          setUpgradeForm={setUpgradeForm}
          handleUpgradeStaff={handleUpgradeStaff}
          busLocations={busLocations}
          isAddingNewBusLoc={isAddingNewBusLoc}
          setIsAddingNewBusLoc={setIsAddingNewBusLoc}
          newBusLocInput={newBusLocInput}
          setNewBusLocInput={setNewBusLocInput}
          handleSaveNewBusLocation={handleSaveNewBusLocation}
          targetClassId={targetClassId}
          setTargetClassId={setTargetClassId}
          handlePromoteRepeat={handlePromoteRepeat}
        />
        <BulkStudentRegisterModal
          visible={bulkRegisterModalVisible}
          onClose={() => setBulkRegisterModalVisible(false)}
          classes={allClasses}
          selectedClassId={selectedClassId}
          onRegister={handleBulkRegisterStudents}
          showToast={showToast}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: "#fff",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 15,
    ...Platform.select({
      web: { cursor: 'pointer' } as any,
      default: {}
    }),
  },
  headerTitle: { fontSize: 20, fontWeight: "800", color: "#1E293B" },
  headerSub: { fontSize: 12, color: "#64748B", fontWeight: "600" },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      web: { cursor: 'pointer' } as any,
      default: {}
    }),
  },
  searchContainer: {
    paddingHorizontal: 20,
    paddingBottom: 15,
    backgroundColor: "#fff",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
    borderRadius: 15,
    paddingHorizontal: 15,
    height: 50,
  },
  bulkImportButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 12,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    ...SHADOWS.small,
  },
  bulkImportButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 15,
    color: "#1E293B",
    fontWeight: "600",
  },
  filterRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingBottom: 15,
    backgroundColor: "#fff",
    gap: 12,
  },
  studentStatsBar: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingBottom: 14,
    backgroundColor: "#fff",
    gap: 8,
    alignItems: "center",
  },
  statChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: (COLORS.primary || "#2e86de") + "15",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  statChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  emptyActionBtnSecondary: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    ...Platform.select({
      web: { cursor: 'pointer' } as any,
      default: {}
    }),
  },
  emptyActionBtnSecondaryText: {
    color: "#475569",
    fontWeight: "700",
    fontSize: 14,
  },
  emptyActionBtnPrimary: {
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    ...SHADOWS.small,
    ...Platform.select({
      web: { cursor: 'pointer' } as any,
      default: {}
    }),
  },
  emptyActionBtnPrimaryText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 14,
  },
  pickerContainer: {
    flex: 1,
    minHeight: 50,
    height: 50,
    backgroundColor: "#F1F5F9",
    borderRadius: 14,
    justifyContent: "center",
    paddingTop: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    ...Platform.select({
      web: { cursor: 'pointer' } as any,
      default: {}
    }),
  },
  miniLabel: {
    fontSize: 9,
    fontWeight: "800",
    color: "#64748B",
    position: 'absolute',
    top: 6,
    left: 12,
    zIndex: 1,
    letterSpacing: 0.5
  },
  picker: { height: 40, marginLeft: -8, color: '#1E293B' },
  graduateBtn: {
    height: 50,
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 16,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    ...SHADOWS.small,
    ...Platform.select({
      web: { cursor: 'pointer' } as any,
      default: {}
    }),
  },
  graduateBtnText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  listContent: { flexGrow: 1, paddingBottom: 100 },
  loadingState: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 10, color: "#64748B", fontWeight: "600" },
  emptyState: { alignItems: "center", marginTop: 60 },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E293B",
    marginTop: 15,
  },
  emptySub: { fontSize: 14, color: "#64748B", marginTop: 5 },
  selectAllRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  selectAllText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.primary,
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
    ...Platform.select({
      web: { cursor: 'pointer' } as any,
      default: {}
    }),
  },
  errorButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  resetRequestBanner: {
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 6,
    padding: 12,
    backgroundColor: "#FEF3C7",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#F59E0B",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    ...SHADOWS.small,
  },
  resetIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#D97706",
    justifyContent: "center",
    alignItems: "center",
  },
  resetBannerTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#92400E",
  },
  resetBannerSub: {
    fontSize: 11,
    fontWeight: "600",
    color: "#B45309",
    marginTop: 1,
  },
  reviewResetBtn: {
    backgroundColor: "#D97706",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  reviewResetText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 12,
  },
});
