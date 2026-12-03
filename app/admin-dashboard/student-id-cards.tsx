import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Modal,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { collection, query, where, getDocs } from "firebase/firestore";
import SVGIcon from "../../components/SVGIcon";
import { useSchoolConfig } from "../../constants/Config";
import { useAcademicConfig } from "../../hooks/useAcademicConfig";
import { useAuth } from "../../contexts/AuthContext";
import { db } from "../../firebaseConfig";
import { getSchoolLogo } from "../../constants/Logos";
import { getSchoolSignature } from "../../constants/Signatures";
import {
  StudentIDCardData,
  StudentIDCardPDFGenerator,
  getNumericStudentId,
} from "../../utils/pdf/StudentIDCardPDFGenerator";
import { StudentIDCardPreview } from "../../components/StudentIDCardPreview";
import { SHADOWS } from "../../constants/theme";
import { sortClasses } from "../../lib/classHelpers";

// Cost-friendly in-memory session cache (TTL: 5 minutes)
let cachedStudentsSession: StudentIDCardData[] | null = null;
let lastCacheTimestamp = 0;
const CACHE_TTL_MS = 5 * 60 * 1000;

export default function StudentIDCardsAdminScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { appUser } = useAuth();
  const config = useSchoolConfig();
  const acadConfig = useAcademicConfig();

  const [students, setStudents] = useState<StudentIDCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedClass, setSelectedClass] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);

  // Modal State
  const [previewStudent, setPreviewStudent] = useState<StudentIDCardData | null>(null);

  const brandPrimary = config.brandPrimary || "#2e86de";
  const brandSecondary = config.brandSecondary || brandPrimary;

  const currentAcademicYear = acadConfig.academicYear || (config as any).academicYear || "2024/2025";
  const schoolLogoAsset = getSchoolLogo(config.schoolId);
  const schoolSigAsset = getSchoolSignature(config.schoolId);

  useEffect(() => {
    let isMounted = true;
    const fetchStudents = async () => {
      // Cost-friendly session cache check (5-minute TTL to prevent redundant Firestore read spikes)
      const now = Date.now();
      if (cachedStudentsSession && (now - lastCacheTimestamp < CACHE_TTL_MS)) {
        if (isMounted) {
          setStudents(cachedStudentsSession);
          setLoading(false);
        }
        return;
      }

      try {
        // Fetch class documents map first
        const classesSnap = await getDocs(collection(db, "classes"));
        const classMap: Record<string, string> = {};
        classesSnap.forEach((cDoc) => {
          const cData = cDoc.data();
          const name = cData.name || cData.className || cDoc.id;
          classMap[cDoc.id] = name;
          classMap[name] = name;
        });

        const q = query(
          collection(db, "users"),
          where("role", "==", "student")
        );
        const snap = await getDocs(q);

        const rawStudents = snap.docs.map((dDoc) => {
          const d = dDoc.data();
          const p = d.profile || {};
          const fName = p.firstName || d.firstName || "";
          const lName = p.lastName || d.lastName || "";
          const fullName = d.fullName || d.displayName || `${fName} ${lName}`.trim() || "Student";

          const rawClass = d.classId || p.classId || d.className || p.className || "";
          const resolvedClassName = classMap[rawClass] || rawClass || "Unassigned";

          return {
            id: dDoc.id,
            studentIdNumber: d.studentIdNumber || d.indexNumber || d.admissionNo,
            fullName,
            className: resolvedClassName,
            academicYear: d.academicYear || p.academicYear || currentAcademicYear,
            photoURL: p.profileImage || p.photoURL || d.photoURL || d.profileImage || p.photoUrl || d.photoUrl || p.image || d.image,
            parentName: d.parentName || p.parentName,
            parentPhone: d.parentPhone || p.parentPhone,
          };
        });

        // Group by class and assign sequential index within class
        const classGroups: { [className: string]: StudentIDCardData[] } = {};
        rawStudents.forEach(s => {
          const cls = s.className || "Unassigned";
          if (!classGroups[cls]) classGroups[cls] = [];
          classGroups[cls].push(s);
        });

        const list: StudentIDCardData[] = [];
        Object.values(classGroups).forEach(classStudents => {
          classStudents.sort((a, b) => a.fullName.localeCompare(b.fullName));
          classStudents.forEach((studentObj, idx) => {
            const studentIndex = idx + 1;
            studentObj.studentIdNumber = getNumericStudentId(studentObj, config.fullName || config.name, studentIndex);
            list.push(studentObj);
          });
        });

        cachedStudentsSession = list;
        lastCacheTimestamp = now;

        if (isMounted) {
          setStudents(list);
          setLoading(false);
        }
      } catch (err) {
        console.error("Error loading students for ID cards:", err);
        if (isMounted) setLoading(false);
      }
    };

    fetchStudents();
    return () => {
      isMounted = false;
    };
  }, [currentAcademicYear]);

  const classList = useMemo(() => {
    const classesSet = new Set<string>();
    students.forEach((s) => {
      if (s.className) classesSet.add(s.className);
    });
    const classObjects = Array.from(classesSet).map((name) => ({ id: name, name }));
    const sortedObjects = sortClasses(classObjects);
    return ["ALL", ...sortedObjects.map((c) => c.name)];
  }, [students]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const matchClass = selectedClass === "ALL" || s.className === selectedClass;
      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        (s.studentIdNumber && s.studentIdNumber.toLowerCase().includes(q));
      return matchClass && matchSearch;
    });
  }, [students, selectedClass, searchQuery]);

  const toggleSelectAll = () => {
    if (selectedStudentIds.length === filteredStudents.length && filteredStudents.length > 0) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(filteredStudents.map((s) => s.id));
    }
  };

  const toggleStudentSelection = (id: string) => {
    if (selectedStudentIds.includes(id)) {
      setSelectedStudentIds(selectedStudentIds.filter((item) => item !== id));
    } else {
      setSelectedStudentIds([...selectedStudentIds, id]);
    }
  };

  const getGenerator = () => {
    return new StudentIDCardPDFGenerator({
      schoolId: config.schoolId,
      schoolName: config.fullName || config.name,
      schoolLogo: schoolLogoAsset,
      signatureUrl: schoolSigAsset,
      primaryColor: config.brandPrimary,
      secondaryColor: config.brandSecondary,
      schoolHotline: config.hotline,
      schoolEmail: config.email,
      schoolAddress: config.address,
      schoolMotto: config.motto,
      academicYear: currentAcademicYear,
    });
  };

  const handleExportBulkPDF = async () => {
    if (selectedStudentIds.length === 0) {
      Alert.alert("No Students Selected", "Please select at least one student to export ID cards.");
      return;
    }

    const selectedList = students.filter((s) => selectedStudentIds.includes(s.id));
    setExporting(true);
    try {
      const generator = getGenerator();
      await generator.generateAndExportPDF(selectedList);
    } catch (err) {
      console.error(err);
      Alert.alert("Export Error", "Failed to export Student ID Cards PDF.");
    } finally {
      setExporting(false);
    }
  };

  const handleExportBulkImage = async () => {
    if (selectedStudentIds.length === 0) {
      Alert.alert("No Students Selected", "Please select at least one student to export ID cards.");
      return;
    }

    const selectedList = students.filter((s) => selectedStudentIds.includes(s.id));
    setExporting(true);
    try {
      const generator = getGenerator();
      await generator.generateAndExportImage(selectedList);
    } catch (err) {
      console.error(err);
      Alert.alert("Export Error", "Failed to export Student ID Cards Image.");
    } finally {
      setExporting(false);
    }
  };

  const handleExportSinglePDF = async (student: StudentIDCardData) => {
    setExporting(true);
    try {
      const generator = getGenerator();
      await generator.generateAndExportPDF([student]);
    } catch (err) {
      console.error(err);
      Alert.alert("Export Error", "Failed to export Student ID Card PDF.");
    } finally {
      setExporting(false);
    }
  };

  const handleExportSingleImage = async (student: StudentIDCardData) => {
    setExporting(true);
    try {
      const generator = getGenerator();
      await generator.generateAndExportImage([student]);
    } catch (err) {
      console.error(err);
      Alert.alert("Export Error", "Failed to export Student ID Card Image.");
    } finally {
      setExporting(false);
    }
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
          <Text style={styles.headerTitle}>STUDENT ID CARD GENERATOR</Text>
          <Text style={styles.headerSubtitle}>
            Academic Year: {currentAcademicYear} • Official Security ID Export
          </Text>
        </View>
      </LinearGradient>

      {/* FILTER & SEARCH BAR */}
      <View style={styles.filterSection}>
        <View style={styles.searchBar}>
          <SVGIcon name="search" size={18} color="#64748B" />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by student name or numeric ID..."
            placeholderTextColor="#94A3B8"
          />
        </View>

        {/* CLASS CHIPS */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.classChipsRow}>
          {classList.map((c) => (
            <TouchableOpacity
              key={c}
              style={[
                styles.classChip,
                selectedClass === c && { backgroundColor: brandPrimary, borderColor: brandPrimary },
              ]}
              onPress={() => setSelectedClass(c)}
            >
              <Text style={[styles.classChipText, selectedClass === c && { color: "#fff" }]}>
                {c === "ALL" ? "All Classes" : c}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* ACTION BAR */}
      <View style={styles.actionBar}>
        <TouchableOpacity style={styles.selectAllBtn} onPress={toggleSelectAll}>
          <View
            style={[
              styles.checkbox,
              selectedStudentIds.length === filteredStudents.length &&
                filteredStudents.length > 0 && {
                  backgroundColor: brandPrimary,
                  borderColor: brandPrimary,
                },
            ]}
          >
            {selectedStudentIds.length === filteredStudents.length && filteredStudents.length > 0 ? (
              <SVGIcon name="checkmark" size={14} color="#fff" />
            ) : null}
          </View>
          <Text style={styles.selectAllText}>
            Select ({selectedStudentIds.length}/{filteredStudents.length})
          </Text>
        </TouchableOpacity>

        <View style={styles.exportGroup}>
          <TouchableOpacity
            style={[
              styles.bulkExportBtn,
              { backgroundColor: brandPrimary },
              selectedStudentIds.length === 0 && styles.btnDisabled,
            ]}
            onPress={handleExportBulkPDF}
            disabled={selectedStudentIds.length === 0 || exporting}
          >
            {exporting ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <SVGIcon name="document-text" size={14} color="#fff" />
                <Text style={styles.bulkExportText}>SAVE PDF</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.bulkExportBtn,
              styles.bulkImgBtn,
              { borderColor: brandPrimary },
              selectedStudentIds.length === 0 && styles.btnDisabled,
            ]}
            onPress={handleExportBulkImage}
            disabled={selectedStudentIds.length === 0 || exporting}
          >
            {exporting ? (
              <ActivityIndicator color={brandPrimary} size="small" />
            ) : (
              <>
                <SVGIcon name="image-outline" size={14} color={brandPrimary} />
                <Text style={[styles.bulkExportText, { color: brandPrimary }]}>SAVE IMAGE</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* STUDENT LIST */}
      {loading ? (
        <ActivityIndicator color={brandPrimary} style={{ marginVertical: 40 }} />
      ) : filteredStudents.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>No Students Found</Text>
          <Text style={styles.emptySub}>Try searching for another name or changing the class filter.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.listContent}>
          {filteredStudents.map((student) => {
            const isSelected = selectedStudentIds.includes(student.id);
            return (
              <View key={student.id} style={[styles.studentCard, isSelected && styles.studentCardSelected]}>
                <TouchableOpacity
                  style={styles.checkboxTouch}
                  onPress={() => toggleStudentSelection(student.id)}
                >
                  <View
                    style={[
                      styles.checkbox,
                      isSelected && { backgroundColor: brandPrimary, borderColor: brandPrimary },
                    ]}
                  >
                    {isSelected ? <SVGIcon name="checkmark" size={14} color="#fff" /> : null}
                  </View>
                </TouchableOpacity>

                {student.photoURL ? (
                  <Image source={{ uri: student.photoURL }} style={styles.studentAvatar} />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarInitials}>
                      {student.fullName ? student.fullName.charAt(0).toUpperCase() : "S"}
                    </Text>
                  </View>
                )}

                <View style={styles.studentInfo}>
                  <Text style={styles.studentName}>{student.fullName}</Text>
                  <Text style={styles.studentSub}>
                    Class: <Text style={{ fontWeight: "700", color: "#0F172A" }}>{student.className}</Text> | ID:{" "}
                    <Text style={{ fontWeight: "700", color: brandPrimary }}>{student.studentIdNumber}</Text>
                  </Text>
                </View>

                <TouchableOpacity
                  style={[styles.previewBtn, { borderColor: brandPrimary }]}
                  onPress={() => setPreviewStudent(student)}
                >
                  <SVGIcon name="eye-outline" size={16} color={brandPrimary} />
                  <Text style={[styles.previewBtnText, { color: brandPrimary }]}>PREVIEW</Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* PREVIEW MODAL */}
      <Modal
        visible={!!previewStudent}
        animationType="slide"
        transparent
        onRequestClose={() => setPreviewStudent(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>STUDENT ID CARD PREVIEW</Text>
              <TouchableOpacity style={styles.closeBtn} onPress={() => setPreviewStudent(null)}>
                <SVGIcon name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            {previewStudent ? (
              <ScrollView contentContainerStyle={{ alignItems: "center", paddingVertical: 10 }}>
                <StudentIDCardPreview
                  student={previewStudent}
                  options={{
                    schoolId: config.schoolId,
                    schoolName: config.fullName || config.name,
                    schoolLogo: schoolLogoAsset,
                    signatureUrl: schoolSigAsset,
                    primaryColor: config.brandPrimary,
                    secondaryColor: config.brandSecondary,
                    schoolHotline: config.hotline,
                    schoolEmail: config.email,
                    schoolAddress: config.address,
                    schoolMotto: config.motto,
                    academicYear: currentAcademicYear,
                  }}
                  onExportPDF={() => handleExportSinglePDF(previewStudent)}
                  onExportImage={() => handleExportSingleImage(previewStudent)}
                  exporting={exporting}
                />
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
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
  filterSection: {
    backgroundColor: "#fff",
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: "#0F172A",
  },
  classChipsRow: {
    flexDirection: "row",
    paddingBottom: 4,
  },
  classChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    marginRight: 8,
  },
  classChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
  },
  actionBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  selectAllBtn: {
    flexDirection: "row",
    alignItems: "center",
  },
  selectAllText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    marginLeft: 8,
  },
  checkboxTouch: {
    padding: 4,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#94A3B8",
    justifyContent: "center",
    alignItems: "center",
  },
  exportGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  bulkExportBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    columnGap: 5,
  },
  bulkImgBtn: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  bulkExportText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
  listContent: {
    padding: 20,
  },
  studentCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    ...SHADOWS.small,
  },
  studentCardSelected: {
    borderColor: "#2563EB",
    backgroundColor: "#EFF6FF",
  },
  studentAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginHorizontal: 10,
  },
  avatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#CBD5E1",
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 10,
  },
  avatarInitials: {
    fontSize: 16,
    fontWeight: "800",
    color: "#475569",
  },
  studentInfo: {
    flex: 1,
  },
  studentName: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0F172A",
  },
  studentSub: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  previewBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    columnGap: 4,
  },
  previewBtnText: {
    fontSize: 10,
    fontWeight: "900",
  },
  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 60,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1E293B",
  },
  emptySub: {
    fontSize: 12,
    color: "#64748B",
    textAlign: "center",
    marginTop: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalContent: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    maxHeight: "90%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: "#0F172A",
    letterSpacing: 0.5,
  },
  closeBtn: {
    padding: 4,
  },
});
