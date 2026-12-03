import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Modal,
    Platform,
    RefreshControl,
    ScrollView,
    StatusBar,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    useWindowDimensions
} from "react-native";

import { useEffect, useRef } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { ClassSelectorModal } from "../../components/admin-dashboard/ClassSelectorModal";
import SVGIcon from "../../components/SVGIcon";
import { VIBE, styles } from "../../constants/admin-dashboard/ManageFeesStyles";
import { SHADOWS } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import {
    Student,
    usePTACharges,
} from "../../hooks/admin-dashboard/usePTACharges";
import { useAcademicConfig } from "../../hooks/useAcademicConfig";

const THEME = {
  primary: "#F59E0B", // PTA Orange
  secondary: "#D97706",
};

const PTAStudentCard = React.memo(
  ({
    item,
    onPress,
    isSelected,
    onToggleSelect,
    isSelectionActive,
  }: {
    item: Student;
    onPress: (student: Student) => void;
    isSelected: boolean;
    onToggleSelect: (student: Student) => void;
    isSelectionActive: boolean;
  }) => {
    const isolatedTotal =
      (item.ptaBalance || 0) +
      (item.admissionBalance || 0) +
      (item.maintenanceBalance || 0) +
      (item.booksBalance || 0) +
      (item.uniformBalance || 0) +
      (item.otherBalance || 0);
    const tuitionBalance = Math.max(
      0,
      (item.walletBalance || 0) - isolatedTotal,
    );

    return (
      <View style={styles.cardWrapper}>
        <TouchableOpacity
          style={[
            styles.financeCard,
            isSelected && {
              borderColor: THEME.primary,
              borderWidth: 1.5,
              backgroundColor: THEME.primary + "0A",
            },
            Platform.OS === "web" && ({ cursor: "pointer" } as any),
          ]}
          activeOpacity={0.7}
          onPress={() => {
            if (isSelectionActive) {
              onToggleSelect(item);
            } else {
              onPress(item);
            }
          }}
          onLongPress={() => onToggleSelect(item)}
        >
          <View style={styles.cardContent}>
            <View style={styles.leftSection}>
              <TouchableOpacity
                onPress={(e) => {
                  e.stopPropagation();
                  onToggleSelect(item);
                }}
                style={{ paddingRight: 8, justifyContent: "center" }}
              >
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                    borderWidth: 2,
                    borderColor: isSelected ? THEME.primary : "#CBD5E1",
                    backgroundColor: isSelected ? THEME.primary : "#fff",
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  {isSelected && (
                    <SVGIcon name="checkmark" size={14} color="#fff" />
                  )}
                </View>
              </TouchableOpacity>

              <View
                style={[
                  styles.avatar,
                  { backgroundColor: THEME.primary + "15" },
                ]}
              >
                <SVGIcon
                  name="people-outline"
                  size={24}
                  color={THEME.primary}
                />
              </View>
              <View style={styles.mainInfo}>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                >
                  <Text style={styles.studentName} numberOfLines={1}>
                    {item.fullName}
                  </Text>
                  {item.exemptions?.includes("pta") && (
                    <View
                      style={{
                        backgroundColor: VIBE.warning + "20",
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                        borderRadius: 4,
                      }}
                    >
                      <Text
                        style={{
                          color: VIBE.warning,
                          fontSize: 8,
                          fontWeight: "900",
                        }}
                      >
                        EXEMPTED
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.tuitionBreakdown}>
                  <View style={styles.breakdownItem}>
                    <Text style={styles.breakdownLabel}>TUITION</Text>
                    <Text style={styles.breakdownValue}>
                      ₵{tuitionBalance.toFixed(0)}
                    </Text>
                  </View>
                  <View style={styles.breakdownItem}>
                    <Text style={styles.breakdownLabel}>PTA BILLED</Text>
                    <Text style={styles.breakdownValue}>
                      ₵{item.ptaBill.toFixed(0)}
                    </Text>
                  </View>
                </View>

                <View style={styles.debtBox}>
                  <Text
                    style={[
                      styles.debtLabel,
                      {
                        color: item.ptaBalance > 0 ? VIBE.danger : VIBE.success,
                      },
                    ]}
                  >
                    {item.ptaBalance > 0 ? "PTA Arrears: " : "Cleared: "}
                  </Text>
                  <Text
                    style={[
                      styles.debtValue,
                      {
                        color: item.ptaBalance > 0 ? VIBE.danger : VIBE.success,
                      },
                    ]}
                  >
                    ₵{Math.abs(item.ptaBalance).toLocaleString()}
                  </Text>
                </View>
              </View>
            </View>
            <SVGIcon name="chevron-forward" size={20} color={VIBE.muted} />
          </View>
        </TouchableOpacity>
      </View>
    );
  },
);

export default function PTACharges() {
  const { width } = useWindowDimensions();
  const { appUser } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const acadConfig = useAcademicConfig();
  const isMounted = useRef(true);
  const isNavigating = useRef(false);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  if (acadConfig.loading || !appUser) {
    return (
      <View
        style={[
          styles.container,
          { justifyContent: "center", alignItems: "center" },
        ]}
      >
        <ActivityIndicator size="large" color={THEME.primary} />
      </View>
    );
  }

  const [selectedClassId, setSelectedClassId] = useState("all");
  const [classModalVisible, setClassModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const {
    loading,
    refreshing,
    saving,
    students,
    classes,
    stats,
    history,
    loadingHistory,
    fetchStudents,
    handleRefresh,
    toggleExemption,
    batchSetExemption,

    // Selection State & Handlers
    selectedStudentUids,
    toggleStudentSelection,
    toggleSelectAll,
    clearSelection,

    // UI state & handlers
    paymentModalVisible,
    setPaymentModalVisible,
    selectedStudent,
    paymentAmount,
    setPaymentAmount,
    receivedFrom,
    setReceivedFrom,
    paymentMethod,
    setPaymentMethod,
    chargeAmount,
    setChargeAmount,
    handleConfirmPayment,
    handleApplyBulkCharge,
    confirmDeletePayment,
    openPaymentModal,
    applyIndividualCharge,
  } = usePTACharges({
    appUser,
    acadConfig,
    showToast,
    selectedClassId,
  });

  const [individualChargeAmount, setIndividualChargeAmount] = useState("");

  const filteredStudents = useMemo(() => {
    const lower = searchQuery.toLowerCase();
    return students.filter((s) => s.fullName.toLowerCase().includes(lower));
  }, [students, searchQuery]);

  const renderStudentItem = useCallback(
    ({ item }: { item: Student }) => (
      <PTAStudentCard
        item={item}
        onPress={openPaymentModal}
        isSelected={selectedStudentUids.has(item.uid)}
        onToggleSelect={(s) => toggleStudentSelection(s.uid)}
        isSelectionActive={selectedStudentUids.size > 0}
      />
    ),
    [openPaymentModal, selectedStudentUids, toggleStudentSelection],
  );

  const ListHeader = useMemo(
    () => (
      <>
        <View
          style={[
            styles.statsDashboard,
            {
              paddingHorizontal: 20,
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 10,
              marginTop: 10,
              paddingBottom: 15,
            },
          ]}
        >
          <LinearGradient
            colors={[THEME.primary, THEME.secondary]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.statBox,
              { flex: 1, minWidth: 105, height: 95, padding: 14, borderRadius: 20 },
            ]}
          >
            <Text style={styles.statLabel}>TERM BILLED</Text>
            <Text style={[styles.statValue, { fontSize: 17 }]} numberOfLines={1} adjustsFontSizeToFit>
              ₵{(stats.totalBilled || 0).toLocaleString()}
            </Text>
            <SVGIcon
              name="receipt"
              size={22}
              color="rgba(255,255,255,0.3)"
              style={{ position: "absolute", bottom: 12, right: 12 }}
            />
          </LinearGradient>
          <LinearGradient
            colors={[VIBE.success, "#059669"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.statBox,
              { flex: 1, minWidth: 105, height: 95, padding: 14, borderRadius: 20 },
            ]}
          >
            <Text style={styles.statLabel}>COLLECTED</Text>
            <Text style={[styles.statValue, { fontSize: 17 }]} numberOfLines={1} adjustsFontSizeToFit>
              ₵{(stats.totalCollected || 0).toLocaleString()}
            </Text>
            <SVGIcon
              name="cash"
              size={22}
              color="rgba(255,255,255,0.3)"
              style={{ position: "absolute", bottom: 12, right: 12 }}
            />
          </LinearGradient>
          <LinearGradient
            colors={
              ((stats.totalBilled || 0) - (stats.totalCollected || 0)) > 0
                ? ["#F59E0B", "#D97706"]
                : ["#10B981", "#059669"]
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.statBox,
              { flex: 1, minWidth: 105, height: 95, padding: 14, borderRadius: 20 },
            ]}
          >
            <Text style={styles.statLabel}>OUTSTANDING</Text>
            <Text style={[styles.statValue, { fontSize: 17 }]} numberOfLines={1} adjustsFontSizeToFit>
              ₵{Math.max(0, (stats.totalBilled || 0) - (stats.totalCollected || 0)).toLocaleString()}
            </Text>
            <SVGIcon
              name={((stats.totalBilled || 0) - (stats.totalCollected || 0)) > 0 ? "alert-circle" : "checkmark-circle"}
              size={22}
              color="rgba(255,255,255,0.3)"
              style={{ position: "absolute", bottom: 12, right: 12 }}
            />
          </LinearGradient>
        </View>

        <View style={{ paddingHorizontal: 20, marginBottom: 25 }}>
          <Text style={styles.listTitle}>
            {selectedStudentUids.size > 0
              ? `APPLY PTA DUE (${selectedStudentUids.size} SELECTED)`
              : "APPLY PTA DUE (CLASS BULK)"}
          </Text>
          <View style={{ marginTop: 10 }}>
            <View
              style={[
                styles.bulkInputContainer,
                { paddingHorizontal: 12, height: 54 },
              ]}
            >
              <TextInput
                style={[styles.bulkInput, { flex: 1, fontSize: 14 }]}
                placeholder="Enter Amount (₵)"
                keyboardType="numeric"
                value={chargeAmount}
                onChangeText={setChargeAmount}
                placeholderTextColor={VIBE.muted}
              />
            </View>
            <TouchableOpacity
              onPress={handleApplyBulkCharge}
              style={{
                marginTop: 10,
                backgroundColor: THEME.primary,
                height: 50,
                borderRadius: 15,
                flexDirection: "row",
                justifyContent: "center",
                alignItems: "center",
                gap: 8,
                ...SHADOWS.small,
                ...Platform.select({
                  web: { cursor: "pointer" } as any,
                  default: {},
                }),
              }}
              activeOpacity={0.8}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <SVGIcon name="add-circle-outline" size={20} color="#fff" />
                  <Text
                    style={{
                      color: "#fff",
                      fontWeight: "900",
                      fontSize: 14,
                      letterSpacing: 0.5,
                    }}
                  >
                    {selectedStudentUids.size > 0
                      ? `APPLY BILL TO ${selectedStudentUids.size} STUDENT(S)`
                      : "APPLY BULK PTA DUE"}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
          {selectedClassId === "all" && selectedStudentUids.size === 0 && (
            <Text
              style={{
                fontSize: 10,
                color: VIBE.danger,
                marginTop: 8,
                fontWeight: "700",
              }}
            >
              * Select a specific class or select individual students to enable
              bulk billing
            </Text>
          )}
        </View>

        <View
          style={{
            marginHorizontal: 20,
            marginBottom: 15,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Text style={styles.listTitle}>STUDENT DIRECTORY</Text>
          {filteredStudents.length > 0 && (
            <TouchableOpacity onPress={toggleSelectAll} activeOpacity={0.7}>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "800",
                  color: THEME.primary,
                }}
              >
                {selectedStudentUids.size === filteredStudents.length
                  ? "Deselect All"
                  : "Select All"}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </>
    ),
    [
      stats,
      chargeAmount,
      setChargeAmount,
      handleApplyBulkCharge,
      saving,
      selectedClassId,
      THEME,
      width,
      selectedStudentUids,
      toggleSelectAll,
      filteredStudents.length,
    ],
  );

  return (
    <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header} pointerEvents="box-none">
        <LinearGradient
          colors={[THEME.primary, THEME.secondary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerTop}
        >
          <View style={styles.navBar}>
            <TouchableOpacity
              onPress={() => {
                if (isNavigating.current) return;
                isNavigating.current = true;
                router.back();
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
              <Text style={styles.headerTitle}>PTA Dues</Text>
              <Text style={styles.headerSub}>ASSOCIATION BILLING</Text>
            </View>
            <TouchableOpacity
              onPress={() => setClassModalVisible(true)}
              style={styles.headerIconBtn}
              activeOpacity={0.7}
            >
              <SVGIcon name="funnel-outline" size={22} color="#fff" />
            </TouchableOpacity>
          </View>

          <View style={styles.selectorGrid}>
            <TouchableOpacity
              style={styles.glassPill}
              onPress={() => setClassModalVisible(true)}
              activeOpacity={0.8}
            >
              <Text style={styles.glassLabel}>TARGET CLASS</Text>
              <Text style={styles.glassValue} numberOfLines={1}>
                {selectedClassId === "all"
                  ? "All Classes"
                  : classes.find((c) => c.id === selectedClassId)?.name ||
                    "Select Class"}
              </Text>
            </TouchableOpacity>
            <View style={styles.glassPill}>
              <Text style={styles.glassLabel}>TERM / YEAR</Text>
              <Text style={styles.glassValue}>
                {acadConfig?.currentTerm || "---"}
              </Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.searchStrip}>
          <View style={styles.searchBar}>
            <SVGIcon name="search" size={18} color={VIBE.muted} />
            <TextInput
              placeholder="Search students..."
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholderTextColor={VIBE.muted}
            />
          </View>
          <TouchableOpacity
            onPress={handleRefresh}
            style={styles.refreshRound}
            activeOpacity={0.7}
          >
            <SVGIcon name="refresh" size={18} color={THEME.primary} />
          </TouchableOpacity>
        </View>

        {selectedStudentUids.size > 0 && (
          <View
            style={{
              backgroundColor: "#FFFBEB",
              borderBottomWidth: 1,
              borderBottomColor: "#FDE68A",
              paddingHorizontal: 16,
              paddingVertical: 10,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <View
                style={{
                  backgroundColor: THEME.primary,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 10,
                }}
              >
                <Text
                  style={{ color: "#fff", fontWeight: "900", fontSize: 11 }}
                >
                  {selectedStudentUids.size} Selected
                </Text>
              </View>

              <TouchableOpacity
                onPress={toggleSelectAll}
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 6,
                  backgroundColor: "#fff",
                  borderWidth: 1,
                  borderColor: VIBE.border,
                }}
              >
                <Text
                  style={{ fontSize: 11, fontWeight: "800", color: VIBE.dark }}
                >
                  {selectedStudentUids.size === filteredStudents.length
                    ? "Clear All"
                    : "Select All"}
                </Text>
              </TouchableOpacity>
            </View>

            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <TouchableOpacity
                onPress={() => batchSetExemption(true)}
                disabled={saving}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  backgroundColor: VIBE.warning + "20",
                  paddingHorizontal: 9,
                  paddingVertical: 5,
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: VIBE.warning + "40",
                }}
              >
                <SVGIcon name="shield-outline" size={13} color={VIBE.warning} />
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: "900",
                    color: VIBE.warning,
                  }}
                >
                  Exempt
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => batchSetExemption(false)}
                disabled={saving}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  backgroundColor: "#fff",
                  paddingHorizontal: 9,
                  paddingVertical: 5,
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: VIBE.border,
                }}
              >
                <SVGIcon
                  name="close-circle-outline"
                  size={13}
                  color={VIBE.muted}
                />
                <Text
                  style={{ fontSize: 10, fontWeight: "800", color: VIBE.muted }}
                >
                  Unexempt
                </Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={clearSelection} style={{ padding: 4 }}>
                <SVGIcon name="close" size={18} color={VIBE.muted} />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      <FlatList
        data={filteredStudents}
        renderItem={renderStudentItem}
        keyExtractor={(item) => item.uid}
        contentContainerStyle={styles.flatListContent}
        onEndReached={() => fetchStudents()}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews={Platform.OS === "android"}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[THEME.primary]}
          />
        }
        ListHeaderComponent={ListHeader}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator
              size="large"
              color={THEME.primary}
              style={{ marginTop: 50 }}
            />
          ) : (
            <View style={styles.emptyWrap}>
              <SVGIcon name="people-outline" size={64} color="#CBD5E1" />
              <Text style={styles.emptyText}>No students found</Text>
            </View>
          )
        }
      />

      <ClassSelectorModal
        visible={classModalVisible}
        onClose={() => setClassModalVisible(false)}
        classes={classes}
        selectedClassId={selectedClassId}
        onSelect={setSelectedClassId}
      />

      <Modal visible={paymentModalVisible} transparent animationType="none">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.overlay}
        >
          <View style={styles.sheetBody}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>
                  {selectedStudent?.fullName}
                </Text>
                <Text
                  style={{ fontSize: 10, fontWeight: "800", color: VIBE.muted }}
                >
                  PTA PAYMENT
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setPaymentModalVisible(false)}
                style={styles.closeRound}
                activeOpacity={0.7}
              >
                <SVGIcon name="close" size={24} color={VIBE.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 40 }}
            >
              <View style={{ gap: 15, marginBottom: 25 }}>
                <Text style={styles.breakdownLabel}>AMOUNT TO PAY (₵)</Text>
                <TextInput
                  style={styles.pillInput}
                  placeholder="0.00"
                  keyboardType="numeric"
                  value={paymentAmount}
                  onChangeText={setPaymentAmount}
                />

                <Text style={styles.breakdownLabel}>RECEIVED FROM</Text>
                <TextInput
                  style={[styles.pillInput, { fontSize: 16 }]}
                  placeholder="Payer Name"
                  value={receivedFrom}
                  onChangeText={setReceivedFrom}
                />
              </View>

              <Text style={styles.breakdownLabel}>PAYMENT METHOD</Text>
              <View style={styles.methodGrid}>
                {["Cash", "Cheque", "Momo", "E-cash"].map((m) => (
                  <TouchableOpacity
                    key={m}
                    activeOpacity={0.7}
                    style={[
                      styles.methodBtn,
                      paymentMethod === m && {
                        backgroundColor: THEME.primary,
                        borderColor: THEME.primary,
                      },
                      Platform.OS === "web" && ({ cursor: "pointer" } as any),
                    ]}
                    onPress={() => setPaymentMethod(m as any)}
                  >
                    <Text
                      style={[
                        styles.methodText,
                        paymentMethod === m && { color: "#fff" },
                      ]}
                    >
                      {m}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View
                style={{
                  marginVertical: 20,
                  padding: 15,
                  backgroundColor: VIBE.light,
                  borderRadius: 15,
                  borderStyle: "dashed",
                  borderWidth: 1,
                  borderColor: VIBE.border,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <View>
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "800",
                        color: VIBE.dark,
                      }}
                    >
                      Individual Exemption
                    </Text>
                    <Text style={{ fontSize: 10, color: VIBE.muted }}>
                      Exclude from bulk PTA billing
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() =>
                      selectedStudent &&
                      toggleExemption(
                        selectedStudent.uid,
                        "pta",
                        !selectedStudent.exemptions?.includes("pta"),
                      )
                    }
                    activeOpacity={0.7}
                    style={{
                      width: 44,
                      height: 24,
                      borderRadius: 12,
                      backgroundColor: selectedStudent?.exemptions?.includes(
                        "pta",
                      )
                        ? VIBE.warning
                        : "#CBD5E1",
                      justifyContent: "center",
                      paddingHorizontal: 2,
                    }}
                  >
                    <View
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 10,
                        backgroundColor: "#fff",
                        alignSelf: selectedStudent?.exemptions?.includes("pta")
                          ? "flex-end"
                          : "flex-start",
                      }}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                onPress={handleConfirmPayment}
                disabled={saving}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={[THEME.primary, THEME.secondary]}
                  style={[
                    styles.saveBtn,
                    Platform.OS === "web" && ({ cursor: "pointer" } as any),
                  ]}
                >
                  {saving ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <Text style={styles.saveBtnText}>CONFIRM PAYMENT</Text>
                      <SVGIcon name="checkmark-circle" size={20} color="#fff" />
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              {/* Standalone Individual Manual Billing section */}
              <View
                style={{
                  marginTop: 25,
                  padding: 18,
                  backgroundColor: VIBE.light,
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: VIBE.border,
                }}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "800",
                    color: VIBE.dark,
                    marginBottom: 4,
                  }}
                >
                  Create Single Manual Charge
                </Text>
                <Text
                  style={{ fontSize: 11, color: VIBE.muted, marginBottom: 15 }}
                >
                  Apply standard itemized fee adjustment to this student
                  independently.
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    gap: 10,
                    alignItems: "center",
                  }}
                >
                  <TextInput
                    style={[
                      styles.pillInput,
                      {
                        flex: 1,
                        height: 48,
                        fontSize: 14,
                        paddingHorizontal: 15,
                        paddingVertical: 0,
                      },
                    ]}
                    placeholder="Amount (₵)"
                    keyboardType="numeric"
                    value={individualChargeAmount}
                    onChangeText={setIndividualChargeAmount}
                  />
                  <TouchableOpacity
                    style={{
                      backgroundColor: THEME.secondary,
                      paddingHorizontal: 20,
                      height: 48,
                      borderRadius: 24,
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                    onPress={async () => {
                      if (selectedStudent && individualChargeAmount) {
                        const amt = parseFloat(individualChargeAmount);
                        if (!isNaN(amt) && amt > 0) {
                          const done = await applyIndividualCharge(
                            selectedStudent,
                            amt,
                            "Late Join Adjustment",
                          );
                          if (done) setIndividualChargeAmount("");
                        }
                      }
                    }}
                  >
                    <Text
                      style={{ color: "#fff", fontWeight: "900", fontSize: 12 }}
                    >
                      APPLY BILL
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.historyBlock}>
                <Text style={styles.blockTitle}>Transaction History</Text>
                {loadingHistory ? (
                  <ActivityIndicator
                    color={THEME.primary}
                    style={{ marginTop: 20 }}
                  />
                ) : history.length > 0 ? (
                  history.map((h, i) => (
                    <TouchableOpacity
                      key={i}
                      style={styles.transactionTile}
                      activeOpacity={0.7}
                      onPress={() => {
                        if (isNavigating.current) return;
                        isNavigating.current = true;
                        setPaymentModalVisible(false);
                        router.push({
                          pathname: "/shared/receipt-view",
                          params: {
                            type: h.type === "pta" ? "bill" : "payment",
                            studentId: selectedStudent?.uid,
                            paymentId: h.receiptNo,
                            year: h.academicYear,
                            term: h.term,
                          },
                        });
                        setTimeout(() => {
                          isNavigating.current = false;
                        }, 800);
                      }}
                      onLongPress={() => confirmDeletePayment(h)}
                    >
                      <View style={styles.tileHeader}>
                        <Text
                          style={[
                            styles.tileAmt,
                            {
                              color:
                                h.type === "pta" ? VIBE.info : VIBE.success,
                            },
                          ]}
                        >
                          ₵{h.amount.toLocaleString()}
                        </Text>
                        <View
                          style={{
                            backgroundColor:
                              h.type === "pta"
                                ? VIBE.info + "15"
                                : VIBE.success + "15",
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                            borderRadius: 8,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 9,
                              fontWeight: "900",
                              color:
                                h.type === "pta" ? VIBE.info : VIBE.success,
                            }}
                          >
                            {h.type === "pta" ? "BILL" : "PAYMENT"}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.tileDetail}>{h.method}</Text>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 12,
                        }}
                      >
                        <TouchableOpacity
                          onPress={(e) => {
                            e.stopPropagation();
                            confirmDeletePayment(h);
                          }}
                          activeOpacity={0.7}
                          style={{ padding: 4 }}
                        >
                          <SVGIcon name="trash" size={16} color={VIBE.danger} />
                        </TouchableOpacity>
                        <SVGIcon
                          name="eye-outline"
                          size={14}
                          color={VIBE.muted}
                        />
                      </View>
                    </TouchableOpacity>
                  ))
                ) : (
                  <Text style={styles.noHistory}>No history available</Text>
                )}
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
