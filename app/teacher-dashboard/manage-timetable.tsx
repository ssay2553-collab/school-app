import { Picker } from "@react-native-picker/picker";
import { useRouter } from "expo-router";
import moment from "moment";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    BackHandler,
    FlatList,
    Modal,
    Platform,
    SafeAreaView,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import SVGIcon from "../../components/SVGIcon";
import { SCHOOL_CONFIG, useSchoolConfig } from "../../constants/Config";
import {
    CAMBRIDGE_SUBJECTS,
    COMMON_ACTIVITIES,
    GES_SUBJECTS,
    MONTESSORI_SUBJECTS,
    SHS_PROGRAMS,
} from "../../constants/Curriculum";
import { normalizeCategory } from "../../constants/tierPermissions";
import { COLORS, SHADOWS } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import {
    useManageTimetable
} from "../../hooks/teacher-dashboard/useManageTimetable";
import { useAcademicConfig } from "../../hooks/useAcademicConfig";
import { dedupeSubjects } from "../../lib/classHelpers";
import { generateTimetablePDF } from "../../utils/pdfGenerator";

const DateTimePicker =
  Platform.OS !== "web"
    ? require("@react-native-community/datetimepicker").default
    : null;

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

const SUBJECT_COLORS: Record<string, string> = {
  Mathematics: "#E0F2FE",
  English: "#FEE2E2",
  Science: "#DCFCE7",
  "Social Studies": "#FEF9C3",
  "Our World Our People (OWOP)": "#FEF9C3",
  OWOP: "#FEF9C3",
  Numeracy: "#E0F2FE",
  "Language and Literacy": "#FEE2E2",
  Creativity: "#FAE8FF",
  Computing: "#F3E8FF",
  RME: "#FFEDD5",
  "Creative Arts": "#FAE8FF",
  French: "#F1F5F9",
  History: "#FEF3C7",
  "Career Technology": "#E0E7FF",
  Break: "#F1F5F9",
  Lunch: "#F1F5F9",
  "Physical Education": "#ECFDF5",
  ICT: "#E0F2FE",
  Biology: "#DCFCE7",
  Chemistry: "#FEF9C3",
  Physics: "#F3E8FF",
  Economics: "#FFEDD5",
  "Business Studies": "#E0E7FF",
  Geography: "#ECFDF5",
  DEFAULT: "#F8FAFC",
};

const getSubjectColor = (subject: string) =>
  SUBJECT_COLORS[subject] || SUBJECT_COLORS.DEFAULT;

const COLUMN_WIDTH = 150;
const DAY_COLUMN_WIDTH = 100;

export default function CreateLessonTimetable() {
  const router = useRouter();
  const { showToast } = useToast();

  const {
    classes,
    selectedClass,
    setSelectedClass,
    curriculum,
    setCurriculum,
    timetableDays,
    numColumns,
    setNumColumns,
    loadingClasses,
    loadingData,
    saving,
    updatePeriod,
    updateColumnPeriod,
    saveTimetable,
    customSubjects,
    setCustomSubjects,
  } = useManageTimetable();

  const { appUser } = useAuth();
  const acadConfig = useAcademicConfig();
  const schoolConfig = useSchoolConfig();

  const [pickerModal, setPickerModal] = useState<{
    day: string;
    col: number;
  } | null>(null);
  const [timeModal, setTimeModal] = useState<{
    col: number;
    type: "start" | "end";
  } | null>(null);
  const [tempTime, setTempTime] = useState(new Date());
  const [exportingPDF, setExportingPDF] = useState(false);
  const [subjectSearchText, setSubjectSearchText] = useState("");
  const isNavigating = useRef(false);

  const brandColor = COLORS.brandPrimary || COLORS.primary || "#2e86de";
  const neutralDark = "#1E293B";

  const handleExportPDF = async () => {
    if (!selectedClass) {
      showToast({ message: "Please select a class first.", type: "error" });
      return;
    }
    setExportingPDF(true);
    try {
      const currentClassObj = classes.find((c) => c.id === selectedClass);
      const className = currentClassObj?.name || "Class";

      const schoolName =
        acadConfig.schoolName ||
        schoolConfig.fullName ||
        schoolConfig.name ||
        SCHOOL_CONFIG.fullName ||
        SCHOOL_CONFIG.name ||
        "School";
      const schoolHotline = schoolConfig.hotline || "";
      const schoolEmail = schoolConfig.email || "";
      const schoolAddress = schoolConfig.address || "";
      const schoolMotto = schoolConfig.motto || "";
      const schoolLogo = (schoolConfig as any).logo || null;

      await generateTimetablePDF(
        {
          className,
          curriculum,
          timetableDays,
          numColumns,
        },
        schoolName,
        schoolHotline,
        schoolEmail,
        schoolAddress,
        schoolMotto,
        schoolLogo,
      );

      showToast({
        message: "Timetable PDF generated successfully!",
        type: "success",
      });
    } catch (error: any) {
      console.error("PDF export error:", error);
      showToast({
        message: error.message || "Failed to generate PDF.",
        type: "error",
      });
    } finally {
      setExportingPDF(false);
    }
  };

  const isPlatinumSchool = normalizeCategory(SCHOOL_CONFIG.category) === "platinum";

  const availableSubjects = useMemo(() => {
    let list = GES_SUBJECTS;
    if (isPlatinumSchool || curriculum === "SHS") {
      list = Array.from(new Set(Object.values(SHS_PROGRAMS).flatMap((p) => p.subjects)));
    } else if (curriculum === "Cambridge") list = CAMBRIDGE_SUBJECTS;
    else if (curriculum === "Montessori") list = MONTESSORI_SUBJECTS;

    const teacherProfileSubjects = Array.from(
      new Set([
        ...(Array.isArray(appUser?.subjects) ? appUser.subjects : []),
        ...(Array.isArray((appUser?.profile as any)?.subjects)
          ? (appUser?.profile as any).subjects
          : []),
      ]),
    ).filter((s): s is string => typeof s === "string" && Boolean(s.trim()));

    return dedupeSubjects([
      ...list,
      ...COMMON_ACTIVITIES,
      ...teacherProfileSubjects,
      ...customSubjects,
    ]).sort();
  }, [curriculum, customSubjects, appUser, isPlatinumSchool]);

  const filteredSubjects = useMemo(() => {
    if (!subjectSearchText.trim()) return availableSubjects;
    const query = subjectSearchText.toLowerCase();
    return availableSubjects.filter((s) => s.toLowerCase().includes(query));
  }, [availableSubjects, subjectSearchText]);

  const handleAddNewSubject = (subjectName: string) => {
    const trimmed = subjectName.trim();
    if (!trimmed) return;

    if (!customSubjects.includes(trimmed)) {
      setCustomSubjects((prev) => [...prev, trimmed]);
    }

    if (pickerModal) {
      updatePeriod(pickerModal.day, pickerModal.col, { subject: trimmed });
      setPickerModal(null);
      setSubjectSearchText("");
      showToast({
        message: `"${trimmed}" added as a custom subject!`,
        type: "success",
      });
    }
  };

  const handleBack = useCallback(() => {
    if (isNavigating.current) return true;
    isNavigating.current = true;
    setTimeout(() => {
      isNavigating.current = false;
    }, 500);

    if (Platform.OS === "web") {
      router.replace("/teacher-dashboard");
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/teacher-dashboard");
    }
    return true;
  }, [router]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", handleBack);
    return () => sub.remove();
  }, [handleBack]);

  const renderSubjectPicker = () => {
    if (!pickerModal) return null;
    const { day, col } = pickerModal;
    const currentSubject = timetableDays[day]?.[col]?.subject || "";

    const isSearchNotInList =
      subjectSearchText.trim().length > 0 &&
      !availableSubjects.some(
        (s) => s.toLowerCase() === subjectSearchText.trim().toLowerCase(),
      );

    return (
      <Modal
        visible
        transparent
        animationType="slide"
        onRequestClose={() => {
          setPickerModal(null);
          setSubjectSearchText("");
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Select Activity / Subject</Text>
                <Text style={styles.modalSub}>
                  {day} • Period {col + 1}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setPickerModal(null);
                  setSubjectSearchText("");
                }}
              >
                <SVGIcon name="close" size={24} color={neutralDark} />
              </TouchableOpacity>
            </View>

            <View style={styles.searchBarContainer}>
              <SVGIcon name="search" size={18} color="#94A3B8" />
              <TextInput
                style={styles.searchBarInput}
                placeholder="Search or type custom subject..."
                placeholderTextColor="#94A3B8"
                value={subjectSearchText}
                onChangeText={setSubjectSearchText}
                autoCorrect={false}
              />
              {subjectSearchText.length > 0 && (
                <TouchableOpacity onPress={() => setSubjectSearchText("")}>
                  <SVGIcon name="close-circle" size={18} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>

            {isSearchNotInList && (
              <TouchableOpacity
                style={[styles.addCustomChip, { backgroundColor: brandColor }]}
                onPress={() => handleAddNewSubject(subjectSearchText)}
              >
                <SVGIcon name="add-circle" size={20} color="#fff" />
                <Text style={styles.addCustomChipText}>
                  Add "{subjectSearchText.trim()}" as Custom Subject
                </Text>
              </TouchableOpacity>
            )}

            <FlatList
              data={filteredSubjects}
              keyExtractor={(item) => item}
              contentContainerStyle={{ padding: 10, paddingBottom: 30 }}
              ListEmptyComponent={
                !isSearchNotInList ? (
                  <View style={{ padding: 20, alignItems: "center" }}>
                    <Text style={{ color: "#94A3B8", fontWeight: "600" }}>
                      No matching subjects found.
                    </Text>
                  </View>
                ) : null
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.subjectItem,
                    currentSubject === item && {
                      backgroundColor: brandColor + "15",
                      borderColor: brandColor,
                    },
                  ]}
                  onPress={() => {
                    updatePeriod(day, col, { subject: item });
                    setPickerModal(null);
                    setSubjectSearchText("");
                  }}
                >
                  <View
                    style={[
                      styles.colorDot,
                      {
                        backgroundColor:
                          getSubjectColor(item) === "#F8FAFC"
                            ? brandColor
                            : getSubjectColor(item),
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.subjectItemText,
                      currentSubject === item && {
                        color: brandColor,
                        fontWeight: "700",
                      },
                    ]}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    );
  };

  const handleTimeChange = (event: any, date?: Date) => {
    if (Platform.OS === "android") setTimeModal(null);
    if (date && timeModal) {
      const timeString = moment(date).format("hh:mm A");
      updateColumnPeriod(
        timeModal.col,
        timeModal.type === "start"
          ? { startTime: timeString }
          : { endTime: timeString },
      );
    }
  };

  const handleWebTimeChange = (
    col: number,
    type: "start" | "end",
    val: string,
  ) => {
    // val is in "HH:mm" 24h format from <input type="time">
    if (!val) return;
    const [h, m] = val.split(":").map(Number);
    const date = new Date();
    date.setHours(h, m, 0, 0);
    const timeString = moment(date).format("hh:mm A");
    updateColumnPeriod(
      col,
      type === "start" ? { startTime: timeString } : { endTime: timeString },
    );
  };

  const openTimePicker = (col: number, type: "start" | "end") => {
    const currentPeriod = timetableDays["Monday"]?.[col];
    const timeVal =
      type === "start" ? currentPeriod?.startTime : currentPeriod?.endTime;

    let d = new Date();
    if (timeVal) {
      const [time, modifier] = timeVal.split(" ");
      let [hours, minutes] = time.split(":").map(Number);
      if (modifier === "PM" && hours < 12) hours += 12;
      if (modifier === "AM" && hours === 12) hours = 0;
      d.setHours(hours, minutes, 0, 0);
    }
    setTempTime(d);
    setTimeModal({ col, type });
  };

  if (loadingClasses) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={brandColor} />
        <Text style={{ marginTop: 10, color: neutralDark }}>
          Fetching Classes...
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <View style={[styles.header, { backgroundColor: brandColor }]}>
        <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
          <SVGIcon name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Manage Timetable</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <TouchableOpacity onPress={handleExportPDF} disabled={exportingPDF}>
            {exportingPDF ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <SVGIcon name="document-text-outline" size={24} color="#fff" />
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={saveTimetable} disabled={saving}>
            {saving ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <SVGIcon name="save" size={24} color="#fff" />
            )}
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.controls}>
        <View style={styles.controlRow}>
          <View style={{ flex: 1, marginRight: 10 }}>
            <View style={styles.pickerContainer}>
              <Text style={styles.label}>SELECT CLASS</Text>
              <Picker
                selectedValue={selectedClass}
                onValueChange={(val) => setSelectedClass(val)}
                style={styles.picker}
              >
                {classes.map((c) => (
                  <Picker.Item key={c.id} label={c.name} value={c.id} />
                ))}
              </Picker>
            </View>
          </View>
          <View style={{ width: 120 }}>
            <View style={styles.pickerContainer}>
              <Text style={styles.label}>PERIODS</Text>
              <Picker
                selectedValue={numColumns}
                onValueChange={(v) => setNumColumns(v)}
                style={styles.picker}
              >
                {[4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
                  <Picker.Item key={n} label={n.toString()} value={n} />
                ))}
              </Picker>
            </View>
          </View>
        </View>
      </View>

      {loadingData ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={brandColor} />
          <Text style={{ marginTop: 10 }}>Loading Timetable...</Text>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              {/* Header Row */}
              <View style={styles.gridHeader}>
                <View
                  style={[
                    styles.gridCell,
                    {
                      width: DAY_COLUMN_WIDTH,
                      backgroundColor: "#F1F5F9",
                      height: 110,
                    },
                  ]}
                >
                  <Text style={styles.gridHeaderText}>DAY</Text>
                </View>
                {Array.from({ length: numColumns }).map((_, i) => {
                  const firstDayPeriod = timetableDays["Monday"]?.[i];

                  // Convert "10:30 AM" to "10:30" (24h) for web input
                  const getWebTimeValue = (timeStr?: string) => {
                    if (!timeStr) return "";
                    try {
                      const [time, modifier] = timeStr.split(" ");
                      let [hours, minutes] = time.split(":").map(Number);
                      if (modifier === "PM" && hours < 12) hours += 12;
                      if (modifier === "AM" && hours === 12) hours = 0;
                      return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
                    } catch (e) {
                      return "";
                    }
                  };

                  return (
                    <View
                      key={i}
                      style={[
                        styles.gridCell,
                        {
                          width: COLUMN_WIDTH,
                          backgroundColor: "#F1F5F9",
                          height: 110,
                        },
                      ]}
                    >
                      <Text style={styles.gridHeaderText}>PERIOD {i + 1}</Text>
                      <View style={styles.timeControlRow}>
                        {Platform.OS === "web" ? (
                          <View style={{ gap: 4, alignItems: "center" }}>
                            <input
                              type="time"
                              value={getWebTimeValue(firstDayPeriod?.startTime)}
                              onChange={(e) =>
                                handleWebTimeChange(i, "start", e.target.value)
                              }
                              style={webTimeStyles}
                            />
                            <Text style={{ fontSize: 10, color: "#94A3B8" }}>
                              -
                            </Text>
                            <input
                              type="time"
                              value={getWebTimeValue(firstDayPeriod?.endTime)}
                              onChange={(e) =>
                                handleWebTimeChange(i, "end", e.target.value)
                              }
                              style={webTimeStyles}
                            />
                          </View>
                        ) : (
                          <>
                            <TouchableOpacity
                              style={styles.timeInputBtn}
                              onPress={() => openTimePicker(i, "start")}
                            >
                              <Text style={styles.timeInputText}>
                                {firstDayPeriod?.startTime || "Start"}
                              </Text>
                            </TouchableOpacity>
                            <Text style={{ fontSize: 10, color: "#94A3B8" }}>
                              -
                            </Text>
                            <TouchableOpacity
                              style={styles.timeInputBtn}
                              onPress={() => openTimePicker(i, "end")}
                            >
                              <Text style={styles.timeInputText}>
                                {firstDayPeriod?.endTime || "End"}
                              </Text>
                            </TouchableOpacity>
                          </>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                {DAYS.map((day) => (
                  <View key={day} style={styles.gridRow}>
                    <View
                      style={[
                        styles.gridCell,
                        { width: DAY_COLUMN_WIDTH, backgroundColor: "#fff" },
                      ]}
                    >
                      <Text style={styles.dayText}>
                        {day.substring(0, 3).toUpperCase()}
                      </Text>
                    </View>
                    {Array.from({ length: numColumns }).map((_, i) => {
                      const period = timetableDays[day]?.[i] || { subject: "" };
                      const bgColor = getSubjectColor(period.subject);
                      return (
                        <TouchableOpacity
                          key={i}
                          style={[
                            styles.gridCell,
                            { width: COLUMN_WIDTH, backgroundColor: bgColor },
                          ]}
                          onPress={() => setPickerModal({ day, col: i })}
                        >
                          <Text
                            style={[
                              styles.periodText,
                              !period.subject && { color: "#94A3B8" },
                            ]}
                            numberOfLines={2}
                          >
                            {period.subject || "Select Activity"}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ))}
              </ScrollView>
            </View>
          </ScrollView>

          <View style={styles.legend}>
            <Text style={styles.legendTitle}>
              Subject Grouping (based on {curriculum} curriculum)
            </Text>
            <View style={styles.legendGrid}>
              {availableSubjects.slice(0, 6).map((s) => (
                <View key={s} style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendColor,
                      { backgroundColor: getSubjectColor(s) },
                    ]}
                  />
                  <Text style={styles.legendText}>{s}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      )}
      {renderSubjectPicker()}

      <TouchableOpacity
        style={[styles.saveFab, { backgroundColor: brandColor }]}
        onPress={saveTimetable}
        disabled={saving}
      >
        {saving ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <View style={styles.fabContent}>
            <Text style={styles.saveFabText}>
              SAVE TIMETABLE & SET REMINDERS
            </Text>
            <SVGIcon name="checkmark-done" size={20} color="#fff" />
          </View>
        )}
      </TouchableOpacity>

      {timeModal &&
        DateTimePicker &&
        (Platform.OS === "ios" ? (
          <Modal visible transparent animationType="fade">
            <View style={styles.modalOverlay}>
              <View style={styles.timePickerContainer}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>
                    Set {timeModal.type === "start" ? "Start" : "End"} Time
                  </Text>
                  <TouchableOpacity onPress={() => setTimeModal(null)}>
                    <Text style={{ color: brandColor, fontWeight: "700" }}>
                      Done
                    </Text>
                  </TouchableOpacity>
                </View>
                <DateTimePicker
                  value={tempTime}
                  mode="time"
                  display="spinner"
                  onChange={handleTimeChange}
                />
              </View>
            </View>
          </Modal>
        ) : (
          <DateTimePicker
            value={tempTime}
            mode="time"
            display="default"
            onChange={handleTimeChange}
          />
        ))}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    height: 60,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 15,
    ...SHADOWS.medium,
  },
  headerTitle: { fontSize: 18, fontWeight: "900", color: "#fff" },
  backBtn: { padding: 5 },
  controls: {
    padding: 15,
    backgroundColor: "#F8FAFC",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  controlRow: { flexDirection: "row", alignItems: "center" },
  label: {
    fontSize: 10,
    fontWeight: "900",
    color: "#64748B",
    position: "absolute",
    top: 12,
    left: 12,
    zIndex: 1,
  },
  pickerContainer: {
    backgroundColor: "#fff",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    minHeight: 65,
    justifyContent: "center",
    paddingTop: 12,
    position: "relative",
  },
  picker: { height: 45, width: "100%", marginLeft: -10 },
  gridHeader: { flexDirection: "row" },
  gridRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  gridCell: {
    height: 80,
    padding: 10,
    justifyContent: "center",
    alignItems: "center",
    borderRightWidth: 1,
    borderRightColor: "#E2E8F0",
  },
  gridHeaderText: { fontSize: 11, fontWeight: "900", color: "#64748B" },
  dayText: { fontSize: 13, fontWeight: "900", color: "#1E293B" },
  periodText: {
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
    color: "#1E293B",
  },
  timeControlRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 8,
  },
  timeInputBtn: {
    backgroundColor: "#fff",
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    minWidth: 60,
    alignItems: "center",
  },
  timeInputText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#1E293B",
  },
  timePickerContainer: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    paddingBottom: 20,
  },
  legend: { padding: 15, backgroundColor: "#F1F5F9" },
  legendTitle: {
    fontSize: 10,
    fontWeight: "900",
    color: "#64748B",
    marginBottom: 10,
    textTransform: "uppercase",
  },
  legendGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  legendItem: { flexDirection: "row", alignItems: "center", width: "45%" },
  legendColor: {
    width: 12,
    height: 12,
    borderRadius: 3,
    marginRight: 6,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  legendText: { fontSize: 11, color: "#475569", fontWeight: "600" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    height: "60%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  modalTitle: { fontSize: 18, fontWeight: "900", color: "#1E293B" },
  modalSub: { fontSize: 12, color: "#64748B", marginTop: 2, fontWeight: "600" },
  searchBarContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginHorizontal: 15,
    marginTop: 10,
    marginBottom: 5,
    paddingHorizontal: 12,
    height: 46,
    gap: 8,
  },
  searchBarInput: {
    flex: 1,
    fontSize: 14,
    color: "#1E293B",
    fontWeight: "600",
  },
  addCustomChip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 15,
    marginVertical: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 8,
  },
  addCustomChipText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "800",
  },
  subjectItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#F1F5F9",
  },
  subjectItemText: { fontSize: 15, color: "#475569", fontWeight: "600" },
  colorDot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  saveFab: {
    position: "absolute",
    bottom: 20,
    left: 20,
    right: 20,
    height: 60,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    ...SHADOWS.large,
    elevation: 5,
  },
  fabContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  saveFabText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1,
  },
});

const webTimeStyles = {
  border: "1px solid #E2E8F0",
  borderRadius: "4px",
  padding: "2px 4px",
  fontSize: "10px",
  fontWeight: "700",
  color: "#1E293B",
  fontFamily: "inherit",
  width: "80px",
  textAlign: "center" as const,
};
