import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Animated,
    BackHandler,
    FlatList,
    Platform,
    RefreshControl,
    StatusBar,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Components
import { ClassSelectorModal } from "../../components/admin-dashboard/ClassSelectorModal";
import { FeeBulkActionStrip } from "../../components/admin-dashboard/FeeBulkActionStrip";
import { FeeConfirmModal } from "../../components/admin-dashboard/FeeConfirmModal";
import { FeeHeader } from "../../components/admin-dashboard/FeeHeader";
import { FeeModeTabs } from "../../components/admin-dashboard/FeeModeTabs";
import { FeePaymentModal } from "../../components/admin-dashboard/FeePaymentModal";
import { FeeSearchStrip } from "../../components/admin-dashboard/FeeSearchStrip";
import { FeeStatsDashboard } from "../../components/admin-dashboard/FeeStatsDashboard";
import { FeeStudentCard } from "../../components/admin-dashboard/FeeStudentCard";
import { FeeAddDiscountModal } from "../../components/admin-dashboard/FeeAddDiscountModal";
import { TierProtectedRoute } from "../../components/TierProtectedRoute";
import SVGIcon from "../../components/SVGIcon";

// Constants & Hooks
import { VIBE, styles } from "../../constants/admin-dashboard/ManageFeesStyles";
import { StudentDraft } from "../../constants/admin-dashboard/ManageFeesTypes";
import { SCHOOL_CONFIG } from "../../constants/Config";
import { COLORS } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { useFeeStats } from "../../hooks/admin-dashboard/useFeeStats";
import { useManageFees } from "../../hooks/admin-dashboard/useManageFees";
import { useAcademicConfig } from "../../hooks/useAcademicConfig";

export default function ManageFees() {
  const { appUser } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const acadConfig = useAcademicConfig();
  const scrollY = useRef(new Animated.Value(0)).current;
  const isNavigating = useRef(false);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const [addDiscountModalVisible, setAddDiscountModalVisible] = useState(false);

  const {
    saving,
    activeMode,
    setActiveMode,
    searchQuery,
    setSearchQuery,
    showArchived,
    setShowArchived,
    statusFilter,
    setStatusFilter,
    selectedClassId,
    setSelectedClassId,
    selectedStudentUids,
    termBillAmount,
    setTermBillAmount,
    discountAmount,
    setDiscountAmount,
    individualBillOverrides,
    setIndividualBillOverrides,
    individualDiscountOverrides,
    setIndividualDiscountOverrides,
    classes,
    academicYear,
    term,
    filteredStudents,
    totalProfileDiscountsSum,
    inconsistentCount,
    dailyModalVisible,
    setDailyModalVisible,
    selectedDailyDate,
    setSelectedDailyDate,
    dailyPayments,
    loadingDaily,
    handleLogPayment,
    handleDeletePayment,
    handleNormalizeDiscounts,
    saveFees,
    saveDiscounts,
    toggleSelectAll,
    toggleStudentSelection,
    setSelectedStudentUids,
    isConfigMissing,
    students,
    loading,
    refreshing,
    fetchStudents,
    handleRefresh,
    fetchingMore,
    selectorModal,
    setSelectorModal,
    billModalVisible,
    setBillModalVisible,
    paymentModalVisible,
    setPaymentModalVisible,
    discountModalVisible,
    setDiscountModalVisible,
    selectedStudent,
    setSelectedStudent,
    paymentAmount,
    setPaymentAmount,
    receivedFrom,
    setReceivedFrom,
    paymentMethod,
    setPaymentMethod,
    paymentDate,
    setPaymentDate,
    paymentCategory,
    setPaymentCategory,
    canView,
    canEdit,
    isSuperAdmin,
  } = useManageFees({
    appUser,
    showToast,
    acadConfig,
  });

  const { stats } = useFeeStats(
    academicYear,
    term,
    selectedClassId,
    showArchived,
  );

  const primaryBrand =
    SCHOOL_CONFIG.primaryColor || COLORS.primary || VIBE.primary;
  const secondaryBrand = SCHOOL_CONFIG.secondaryColor || primaryBrand;

  const headerHeight = scrollY.interpolate({
    inputRange: [0, 80],
    outputRange: [135, 75],
    extrapolate: "clamp",
  });

  const selectorGridOpacity = scrollY.interpolate({
    inputRange: [0, 60],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  const selectorGridHeight = scrollY.interpolate({
    inputRange: [0, 60],
    outputRange: [45, 0],
    extrapolate: "clamp",
  });

  useEffect(() => {
    if (appUser && !canView && isMounted.current) {
      showToast({
        message:
          "Access Denied: You do not have permission to view fees management.",
        type: "error",
      });
      if (!isNavigating.current) {
        isNavigating.current = true;
        router.replace("/admin-dashboard");
      }
    }
  }, [appUser, canView]);

  useEffect(() => {
    if (appUser && canView && !canEdit && isMounted.current) {
      if (!isNavigating.current) {
        isNavigating.current = true;
        router.replace({
          pathname: "/admin-dashboard/FeeReports",
          params: {
            classId: selectedClassId || "all",
            academicYear: academicYear || "",
            term: term || "",
          },
        });
      }
    }
  }, [appUser, canView, canEdit, selectedClassId, academicYear, term]);

  useEffect(() => {
    const onBackPress = () => {
      if (selectorModal.visible) {
        setSelectorModal({ visible: false, type: null });
        return true;
      }
      if (billModalVisible) {
        setBillModalVisible(false);
        return true;
      }
      if (paymentModalVisible) {
        setPaymentModalVisible(false);
        setSelectedStudent(null);
        setPaymentAmount("");
        setReceivedFrom("");
        setPaymentMethod("Cash");
        setPaymentDate(new Date());
        setPaymentCategory("general");
        return true;
      }
      if (dailyModalVisible) {
        setDailyModalVisible(false);
        return true;
      }
      return false;
    };

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      onBackPress,
    );
    return () => subscription.remove();
  }, [
    selectorModal.visible,
    billModalVisible,
    paymentModalVisible,
    dailyModalVisible,
  ]);

  const renderStudentItem = useCallback(
    ({ item }: { item: StudentDraft }) => {
      return (
        <FeeStudentCard
          item={item}
          isSelected={selectedStudentUids.has(item.uid)}
          activeMode={activeMode}
          onPress={() => {
            if (activeMode === "billing" || activeMode === "discounts") {
              toggleStudentSelection(item.uid);
            } else {
              setPaymentAmount("");
              setReceivedFrom("");
              setPaymentMethod("Cash");
              setSelectedStudent(item);
              setPaymentDate(new Date());
              setPaymentModalVisible(true);
            }
          }}
          canEdit={canEdit}
          individualBillOverrides={individualBillOverrides}
          termBillAmount={termBillAmount}
          setIndividualBillOverrides={setIndividualBillOverrides}
          individualDiscountOverrides={individualDiscountOverrides}
          discountAmount={discountAmount}
          setIndividualDiscountOverrides={setIndividualDiscountOverrides}
          onViewLedger={() => {
            if (isNavigating.current) return;
            isNavigating.current = true;
            router.push({
              pathname: "/admin-dashboard/student-fee-history",
              params: { studentId: item.uid, academicYear, term },
            });
            setTimeout(() => {
              isNavigating.current = false;
            }, 500);
          }}
        />
      );
    },
    [
      selectedStudentUids,
      activeMode,
      termBillAmount,
      individualBillOverrides,
      discountAmount,
      individualDiscountOverrides,
      canEdit,
      toggleStudentSelection,
      academicYear,
      term,
      router,
    ],
  );

  if (!appUser || !canView) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.errorContainer}>
          <SVGIcon
            name="lock-closed"
            size={60}
            color={COLORS.secondary || "#c53b59"}
          />
          <Text style={styles.errorTitle}>Access Denied</Text>
          <Text style={styles.errorSub}>
            You do not have the required permissions to manage fees.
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

  if (canView && !canEdit) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" color={primaryBrand} />
          <Text style={{ marginTop: 12, color: "#64748B", fontWeight: "600" }}>
            Loading Financial Reports...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <TierProtectedRoute featureId="admin_manage_fees">
      <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
      <StatusBar barStyle="dark-content" />
      <FeeHeader
        primaryBrand={primaryBrand}
        secondaryBrand={secondaryBrand}
        headerHeight={headerHeight}
        selectorGridOpacity={selectorGridOpacity}
        selectorGridHeight={selectorGridHeight}
        onBack={() => {
          if (isNavigating.current) return;
          isNavigating.current = true;
          router.replace("/admin-dashboard");
        }}
        onSelectClass={() => setSelectorModal({ visible: true, type: "class" })}
        selectedClassId={selectedClassId}
        classes={classes}
        academicYear={academicYear}
        term={term}
      />

      <View style={styles.mainBody}>
        <FlatList
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: false },
          )}
          scrollEventThrottle={16}
          ListHeaderComponent={
            <>
              <FeeSearchStrip
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                showArchived={showArchived}
                setShowArchived={setShowArchived}
                onPrintReports={() => {
                  if (isNavigating.current) return;
                  isNavigating.current = true;
                  router.push({
                    pathname: "/admin-dashboard/FeeReports",
                    params: { classId: selectedClassId, academicYear, term },
                  });
                  setTimeout(() => {
                    isNavigating.current = false;
                  }, 500);
                }}
                onRefresh={handleRefresh}
                onShowDaily={() => {
                  if (isNavigating.current) return;
                  isNavigating.current = true;
                  router.push({
                    pathname: "/admin-dashboard/FeeDailyTransactions",
                    params: { academicYear, term },
                  });
                  setTimeout(() => {
                    isNavigating.current = false;
                  }, 500);
                }}
                onNormalize={handleNormalizeDiscounts}
                isSuperAdmin={isSuperAdmin}
                inconsistentCount={inconsistentCount}
              />

              {!isConfigMissing && (
                <FeeModeTabs
                  activeMode={activeMode}
                  setActiveMode={setActiveMode}
                />
              )}

              {isConfigMissing && (
                <View style={styles.warningStrip}>
                  <SVGIcon name="alert-circle" size={18} color="#92400E" />
                  <Text style={styles.warningText}>
                    Academic configuration is missing. Term-based billing is
                    disabled.
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      if (isNavigating.current) return;
                      isNavigating.current = true;
                      router.push("/academic-calendar");
                      setTimeout(() => {
                        isNavigating.current = false;
                      }, 500);
                    }}
                  >
                    <Text style={styles.warningLink}>Configure Now</Text>
                  </TouchableOpacity>
                </View>
              )}

              {!isConfigMissing && activeMode !== "payment" && (
                <FeeBulkActionStrip
                  activeMode={activeMode}
                  amount={
                    activeMode === "billing" ? termBillAmount : discountAmount
                  }
                  setAmount={
                    activeMode === "billing"
                      ? setTermBillAmount
                      : setDiscountAmount
                  }
                  canEdit={canEdit}
                  onToggleSelectAll={toggleSelectAll}
                  filteredStudents={filteredStudents}
                  selectedStudentUids={selectedStudentUids}
                />
              )}

              <FeeStatsDashboard
                stats={stats}
                activeMode={activeMode}
                studentsCount={students.length}
                searchQuery={searchQuery}
                totalProfileDiscountsSum={totalProfileDiscountsSum}
                filteredStudentsCount={filteredStudents.length}
              />

              <View style={styles.listHeaderRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={styles.listTitle}>Student Directory</Text>
                  {activeMode === "discounts" && canEdit && (
                    <TouchableOpacity
                      onPress={() => setAddDiscountModalVisible(true)}
                      style={{
                        marginLeft: 10,
                        backgroundColor: VIBE.primary,
                        borderRadius: 16,
                        width: 28,
                        height: 28,
                        justifyContent: 'center',
                        alignItems: 'center',
                        flexDirection: 'row',
                      }}
                      activeOpacity={0.8}
                    >
                      <SVGIcon name="add" size={16} color="#fff" />
                    </TouchableOpacity>
                  )}
                </View>
                <View style={styles.filterChips}>
                  {["all", "debt", "cleared"].map((f) => (
                    <TouchableOpacity
                      key={f}
                      style={[
                        styles.filterChip,
                        statusFilter === f && {
                          backgroundColor: VIBE.primary,
                          borderColor: VIBE.primary,
                        },
                        Platform.OS === "web" && ({ cursor: "pointer" } as any),
                      ]}
                      activeOpacity={0.7}
                      onPress={() => setStatusFilter(f as any)}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          statusFilter === f && { color: "#fff" },
                        ]}
                      >
                        {f === "cleared" ? "PAID" : f.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </>
          }
          data={filteredStudents}
          extraData={{
            activeMode,
            termBillAmount,
            individualBillOverrides,
            selectedStudentUids,
          }}
          keyExtractor={(item, index) => item?.uid || index.toString()}
          onEndReached={() => fetchStudents(false)}
          renderItem={renderStudentItem}
          contentContainerStyle={styles.flatListContent}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
          removeClippedSubviews={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[VIBE.primary]}
            />
          }
          ListEmptyComponent={
            !loading ? (
              <View style={styles.emptyWrap}>
                <SVGIcon name="people" size={64} color="#CBD5E1" />
                <Text style={styles.emptyText}>No records found</Text>
              </View>
            ) : (
              <ActivityIndicator
                size="large"
                color={VIBE.primary}
                style={{ marginTop: 50 }}
              />
            )
          }
        />

        {activeMode !== "payment" &&
          selectedStudentUids.size > 0 &&
          canEdit && (
            <View style={styles.fabWrap}>
              <TouchableOpacity
                style={styles.mainFab}
                activeOpacity={0.8}
                onPress={() =>
                  activeMode === "billing"
                    ? setBillModalVisible(true)
                    : setDiscountModalVisible(true)
                }
              >
                <LinearGradient
                  colors={
                    activeMode === "billing"
                      ? [VIBE.primary, VIBE.purple]
                      : [VIBE.success, VIBE.info]
                  }
                  style={styles.fabGrad}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <Text style={styles.fabText}>
                    APPLY {activeMode === "billing" ? "BILLS" : "DISCOUNTS"} (
                    {selectedStudentUids.size})
                  </Text>
                  <SVGIcon
                    name={
                      activeMode === "billing"
                        ? "checkmark-done-circle"
                        : "pricetag"
                    }
                    size={22}
                    color="#fff"
                  />
                </LinearGradient>
              </TouchableOpacity>
            </View>
          )}
      </View>

      <ClassSelectorModal
        visible={selectorModal.visible && selectorModal.type === "class"}
        onClose={() => setSelectorModal({ visible: false, type: null })}
        classes={classes}
        selectedClassId={selectedClassId}
        onSelect={(id) => {
          setSelectedClassId(id);
          setSelectorModal({ visible: false, type: null });
        }}
      />

      <FeePaymentModal
        visible={paymentModalVisible}
        onClose={() => {
          setPaymentModalVisible(false);
          setSelectedStudent(null);
          setPaymentAmount("");
          setReceivedFrom("");
          setPaymentMethod("Cash");
          setPaymentDate(new Date());
          setPaymentCategory("general");
        }}
        selectedStudent={selectedStudent}
        paymentAmount={paymentAmount}
        setPaymentAmount={setPaymentAmount}
        receivedFrom={receivedFrom}
        setReceivedFrom={setReceivedFrom}
        paymentDate={paymentDate}
        setPaymentDate={setPaymentDate}
        paymentMethod={paymentMethod}
        setPaymentMethod={setPaymentMethod}
        paymentCategory={paymentCategory}
        setPaymentCategory={setPaymentCategory}
        onConfirm={handleLogPayment}
        onDeletePayment={(payment) =>
          handleDeletePayment(selectedStudent, payment)
        }
        saving={saving}
        canEdit={canEdit}
      />

      <FeeConfirmModal
        visible={billModalVisible}
        title="Bulk Billing?"
        message={`Apply these adjustments to ${selectedStudentUids.size} accounts?`}
        onConfirm={() => saveFees(selectedStudentUids)}
        onCancel={() => setBillModalVisible(false)}
        confirmColor={VIBE.primary}
        loading={saving}
      />

      <FeeConfirmModal
        visible={discountModalVisible}
        title="Apply Discounts?"
        message={`Apply discounts to ${selectedStudentUids.size} selected students?\nThis will reduce their outstanding balance.`}
        onConfirm={() => saveDiscounts(selectedStudentUids)}
        onCancel={() => setDiscountModalVisible(false)}
        confirmColor={VIBE.success}
        loading={saving}
      />

      <FeeAddDiscountModal
        visible={addDiscountModalVisible}
        onClose={() => setAddDiscountModalVisible(false)}
        students={students}
        academicYear={academicYear}
        term={term}
        showToast={showToast}
        fetchStudents={fetchStudents}
        canEdit={canEdit}
      />
    </SafeAreaView>
  </TierProtectedRoute>
  );
}
