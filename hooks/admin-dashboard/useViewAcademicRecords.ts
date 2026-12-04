import {
  collection,
  doc,
  getDoc,
  getDocsFromServer,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { Alert, Platform } from "react-native";
import { SCHOOL_CONFIG } from "../../constants/Config";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { db } from "../../firebaseConfig";
import {
  calculateCompetitionRanking,
  getAutoRemarks,
  getGradeDetails,
  sortClasses,
} from "../../lib/classHelpers";
import { useAcademicConfig } from "../useAcademicConfig";
import { sendNotification } from "../../src/services/notificationService";

export type ReportType = "End of Term" | "Mid-Term" | "Mock Exams" | "Class Assessment Task (CAT)" | "Trial Test";

export interface ScoreData {
  id: string;
  studentId: string;
  fullName: string;
  total: number;
  position: number;
  grade: string;
  aggregate?: number; // Sum of grades (1-9) for Core 3 + Best 3
  tas?: number; // Sum of raw scores for Core 3 + Best 3
  conduct?: string;
  attitude?: string;
  interest?: string;
  teacherRemarks?: string;
}

export interface ClassStats {
  average: number;
  passRate: number;
  studentCount: number;
}

export function useViewAcademicRecords() {
  const { appUser } = useAuth();
  const { showToast } = useToast();
  const acadConfig = useAcademicConfig();
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  const [loading, setLoading] = useState(true);
  const [listLoading, setListLoading] = useState(false);
  const [fetchingSubjects, setFetchingSubjects] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [savingMetadata, setSavingMetadata] = useState(false);

  const [classes, setClasses] = useState<any[]>([]);
  const [availableSubjects, setAvailableSubjects] = useState<string[]>([]);

  const primary = SCHOOL_CONFIG.primaryColor || "#2e86de";

  const availableYears = useMemo(() => {
    const start = 2024;
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let y = start; y <= currentYear + 3; y++) {
      years.push(`${y}/${y + 1}`);
    }
    if (acadConfig.academicYear && !years.includes(acadConfig.academicYear)) {
      years.push(acadConfig.academicYear);
    }
    return Array.from(new Set(years)).sort().reverse();
  }, [acadConfig.academicYear]);

  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [term, setTerm] = useState("");
  const [selectedReportType, setSelectedReportType] =
    useState<ReportType>("End of Term");
  const [selectedReportNumber, setSelectedReportNumber] = useState(1);

  const [studentScores, setStudentScores] = useState<ScoreData[]>([]);
  const [stats, setStats] = useState<ClassStats | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  // Metadata Editor State
  const [metadataModalVisible, setMetadataModalVisible] = useState(false);
  const [editingStudent, setEditingStudent] = useState<ScoreData | null>(null);
  const [mConduct, setConduct] = useState("Excellent");
  const [mAttitude, setAttitude] = useState("Very Positive");
  const [mInterest, setInterest] = useState("High");
  const [mPromotedTo, setPromotedTo] = useState("");
  const [mNextTermBegins, setNextTermBegins] = useState("");
  const [globalNextTermBegins, setGlobalNextTermBegins] = useState("");
  const [globalPromotedTo, setGlobalPromotedTo] = useState("");
  const [showNextTermPicker, setShowNextTermPicker] = useState(false);
  const [showGlobalNextTermPicker, setShowGlobalNextTermPicker] = useState(false);
  const [mAdminRemarks, setAdminRemarks] = useState("");
  const [mTeacherRemarks, setTeacherRemarks] = useState("");

  const [recalculating, setRecalculating] = useState(false);

  // Sync with global academic config
  useEffect(() => {
    if (!acadConfig.loading && isMounted.current) {
      setSelectedYear(acadConfig.academicYear);
      setTerm(acadConfig.currentTerm);
      if (acadConfig.nextTermBegins) setGlobalNextTermBegins(acadConfig.nextTermBegins);
    }
  }, [acadConfig]);

  // Use onSnapshot for real-time subject list updates
  useEffect(() => {
    if (!selectedClassId || !selectedYear || !term) return;

    setFetchingSubjects(true);
    const isNumbered = ["Class Assessment Task (CAT)", "Trial Test", "Mock Exams"].includes(selectedReportType);
    const q = query(
      collection(db, "academicRecords"),
      where("classId", "==", selectedClassId),
      where("academicYear", "==", selectedYear),
      where("term", "==", term),
      where("reportType", "==", selectedReportType),
      where("status", "in", ["approved", "partially_approved"]),
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        if (!isMounted.current) return;
        const matchingDocs = snap.docs.filter((d) => {
          const data = d.data() as any;
          if (isNumbered) {
            const docNum = Number(data.reportNumber || 1);
            return docNum === Number(selectedReportNumber || 1);
          }
          return true;
        });
        const subs = matchingDocs.map((d) => (d.data() as any).subject).sort();
        setAvailableSubjects(subs);

        if (subs.length > 0) {
          if (!selectedSubject || !subs.includes(selectedSubject)) {
            setSelectedSubject(subs[0]);
          }
        } else {
          setSelectedSubject("");
        }
        setFetchingSubjects(false);
        setRefreshing(false);
      },
      (error) => {
        if (isMounted.current) {
          console.error("onSnapshot Error:", error);
          setFetchingSubjects(false);
          setRefreshing(false);
        }
      },
    );

    return () => unsubscribe();
  }, [selectedClassId, selectedYear, term, selectedReportType, selectedReportNumber]);

  const loadData = useCallback(async () => {
    if (!selectedClassId || !selectedSubject) {
      return showToast({
        message: "Please select a class and an approved subject.",
        type: "error",
      });
    }

    setListLoading(true);
    setHasSearched(true);

    try {
      const isNumbered = ["Class Assessment Task (CAT)", "Trial Test", "Mock Exams"].includes(selectedReportType);
      const allRecordsSnap = await getDocsFromServer(
        query(
          collection(db, "academicRecords"),
          where("classId", "==", selectedClassId),
          where("academicYear", "==", selectedYear),
          where("term", "==", term),
          where("reportType", "==", selectedReportType),
          where("status", "in", ["approved", "partially_approved"]),
        ),
      );

      const matchingDocs = allRecordsSnap.docs.filter((d) => {
        const data = d.data() as any;
        if (isNumbered) {
          const docNum = Number(data.reportNumber || 1);
          return docNum === Number(selectedReportNumber || 1);
        }
        return true;
      });

      // Map to store every student's data across all subjects
      const studentPerformanceMap: Record<
        string,
        {
          fullName: string;
          subjects: Record<string, { grade: number; score: number; maxScore?: number }>;
          subjectScore?: number;
          maxScore?: number;
        }
      > = {};
      const coreSubjects = ["mathematics", "science", "english"];

      matchingDocs.forEach((doc) => {
        const data = doc.data() as any;
        const subName = (data.subject || "").toLowerCase();
        const students = Array.isArray(data.students) ? data.students : [];

        students.forEach((s: any) => {
          if (!studentPerformanceMap[s.studentId]) {
            studentPerformanceMap[s.studentId] = {
              fullName: s.fullName,
              subjects: {},
            };
          }

          let scoreValue = 0;
          if (data.reportType === "End of Term") {
            scoreValue = parseFloat(
              s.finalScore ||
                (
                  parseFloat(s.classScore || 0) + parseFloat(s.exam50 || 0)
                ).toFixed(2),
            );
          } else {
            scoreValue = parseFloat(s.finalScore || s.examsMark || 0);
          }

          const maxScore = Number(data.maxScore || s.maxScore || 100);
          const grade = parseInt(getGradeDetails(scoreValue, maxScore).grade) || 9;
          studentPerformanceMap[s.studentId].subjects[subName] = {
            grade,
            score: scoreValue,
            maxScore,
          };

          if (subName === selectedSubject.toLowerCase()) {
            studentPerformanceMap[s.studentId].subjectScore = scoreValue;
            studentPerformanceMap[s.studentId].maxScore = maxScore;
          }
        });
      });

      const processed = Object.keys(studentPerformanceMap)
        .filter((sid) => studentPerformanceMap[sid].subjectScore !== undefined)
        .map((sid) => {
          const p = studentPerformanceMap[sid];
          const subs = p.subjects;
          const isAssessment = ["Class Assessment Task (CAT)", "Trial Test", "Mid-Term"].includes(selectedReportType);

          let aggregate = 0;
          let tas = 0;

          if (isAssessment) {
            // For Assessments: TAS is simply the sum of all scores (TRS)
            tas = Object.values(subs).reduce((acc, curr) => acc + curr.score, 0);
            aggregate = 0; // Not applicable
          } else {
            // Core 3
            const coreEntries = Object.keys(subs)
              .filter((k) => coreSubjects.includes(k))
              .map((k) => subs[k]);

            // Best 3 Electives
            const electiveEntries = Object.keys(subs)
              .filter((k) => !coreSubjects.includes(k))
              .map((k) => subs[k])
              .sort((a, b) => a.grade - b.grade); // Sort by grade (lower is better)

            const coreGradeSum =
              coreEntries.reduce((a, b) => a + b.grade, 0) +
              Math.max(0, 3 - coreEntries.length) * 9;
            const electiveGradeSum =
              electiveEntries.slice(0, 3).reduce((a, b) => a + b.grade, 0) +
              Math.max(0, 3 - electiveEntries.length) * 9;
            aggregate = coreGradeSum + electiveGradeSum;

            const coreScoreSum = coreEntries.reduce((a, b) => a + b.score, 0);
            const electiveScoreSum = electiveEntries
              .slice(0, 3)
              .reduce((a, b) => a + b.score, 0);
            tas = coreScoreSum + electiveScoreSum;
          }

          return {
            id: sid,
            studentId: sid,
            fullName: p.fullName,
            total: p.subjectScore || 0,
            grade: getGradeDetails(p.subjectScore || 0, p.maxScore || 100).grade,
            aggregate: aggregate,
            tas: tas,
          };
        })
        .sort((a, b) => b.total - a.total)
        .map((s, i) => ({ ...s, position: i + 1 }));

      if (isMounted.current) {
        setStudentScores(processed);

        if (processed.length > 0) {
          const sumValue = processed.reduce(
            (acc: number, curr: any) => acc + curr.total,
            0,
          );
          setStats({
            average: parseFloat((sumValue / processed.length).toFixed(2)),
            studentCount: processed.length,
            passRate: 100,
          });
        } else {
          setStats(null);
        }
      }
    } catch (e) {
      if (isMounted.current) {
        console.error("Load Data Error:", e);
        showToast({ message: "Could not fetch records.", type: "error" });
      }
    } finally {
      if (isMounted.current) {
        setListLoading(false);
      }
    }
  }, [
    selectedClassId,
    selectedSubject,
    selectedYear,
    term,
    selectedReportType,
    showToast
  ]);

  const loadClassesList = async () => {
    try {
      const snap = await getDocsFromServer(collection(db, "classes") as any);
      const list = snap.docs.map((d) => ({
        id: d.id,
        name: (d.data() as any)?.name || d.id,
      }));
      const sorted = sortClasses(list);
      if (isMounted.current) {
        setClasses(sorted);
        if (sorted.length > 0 && !selectedClassId)
          setSelectedClassId(sorted[0].id);
      }
    } catch (e) {
      if (isMounted.current) console.error(e);
    }
  };

  useEffect(() => {
    const init = async () => {
      await loadClassesList();
      if (isMounted.current) setLoading(false);
    };
    init();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
  };

  const handleEditMetadata = async (student: ScoreData) => {
    setEditingStudent(student);

    // 1. Initial Defaults
    let loadedConduct = "Excellent";
    let loadedAttitude = "Very Positive";
    let loadedInterest = "High";
    let loadedTeacherRemarks = "";
    let loadedPromotedTo = "";

    // 2. Fetch Behavioral Records from Teacher Module (Source of truth for conduct/remarks)
    try {
      const yearSlug = selectedYear.replace(/\//g, "-");
      const termSlug = term.replace(/\s+/g, "");
      const behDocId = `behavioral_${selectedClassId}_${yearSlug}_${termSlug}`;
      let behSnap = await getDoc(doc(db, "behavioralRecords", behDocId));

      let studentBeh: any = null;
      if (behSnap.exists()) {
        const behData = behSnap.data();
        const students = Array.isArray(behData.students) ? behData.students : [];
        studentBeh = students.find(
          (s: any) => s.studentId === student.studentId,
        );
      }

      // Fallback query by studentIds array
      if (!studentBeh) {
        try {
          const qBehFallback = query(
            collection(db, "behavioralRecords"),
            where("studentIds", "array-contains", student.studentId),
            where("academicYear", "==", selectedYear),
            where("term", "==", term),
          );
          const fallbackSnap = await getDocsFromServer(qBehFallback);
          if (!fallbackSnap.empty) {
            for (const d of fallbackSnap.docs) {
              const sItem = (d.data().students || []).find(
                (s: any) => s.studentId === student.studentId,
              );
              if (sItem) {
                studentBeh = sItem;
                break;
              }
            }
          }
        } catch (fErr) {
          console.error("Error in fallback behavioral query:", fErr);
        }
      }

      if (studentBeh && isMounted.current) {
        if (studentBeh.conduct) loadedConduct = studentBeh.conduct;
        if (studentBeh.attitude) loadedAttitude = studentBeh.attitude;
        if (studentBeh.interest) loadedInterest = studentBeh.interest;
        if (studentBeh.teacherRemarks) loadedTeacherRemarks = studentBeh.teacherRemarks;
        if (studentBeh.promotedTo) loadedPromotedTo = studentBeh.promotedTo;
      }
    } catch (e) {
      if (isMounted.current) console.log("Error fetching behavioral defaults:", e);
    }

    // Auto-generate admin remarks based on OVERALL Aggregate performance and subject breakdown
    const agg = student.aggregate || 54;
    const autoAdminRemarks = getAutoRemarks(agg, false, (student as any).subjects);
    const autoTeacherRemarks = getAutoRemarks(agg, true, (student as any).subjects);

    if (isMounted.current) {
      setConduct(loadedConduct);
      setAttitude(loadedAttitude);
      setInterest(loadedInterest);
      if (loadedPromotedTo) setPromotedTo(loadedPromotedTo);
      setAdminRemarks(autoAdminRemarks);
      setTeacherRemarks(loadedTeacherRemarks || autoTeacherRemarks);
      setMetadataModalVisible(true);
    }

    // 3. Fetch existing metadata from student-reports if it exists (Admin overrides)
    try {
    const reportSlug = selectedReportType.replace(/\s+/g, "");
    const numSuffix = ["Class Assessment Task (CAT)", "Trial Test", "Mock Exams"].includes(selectedReportType) ? selectedReportNumber : "";
    const reportId =
      `${student.studentId}_${selectedYear}_${term}_${reportSlug}${numSuffix}`.replace(
        /\//g,
        "-",
      );
      const snap = await getDoc(doc(db, "student-reports", reportId));
      if (snap.exists() && isMounted.current) {
        const d = snap.data() as any;
        if (d.assessment?.conduct) setConduct(d.assessment.conduct);
        if (d.assessment?.attitude) setAttitude(d.assessment.attitude);
        if (d.assessment?.interest) setInterest(d.assessment.interest);
        if (d.promotedTo) setPromotedTo(d.promotedTo);
        if (d.nextTermBegins) setNextTermBegins(d.nextTermBegins);
        // Only override auto-remarks if they actually exist in DB
        if (d.adminRemarks) setAdminRemarks(d.adminRemarks);
        if (d.teacherRemarks) setTeacherRemarks(d.teacherRemarks);
      }
    } catch (e) {
      if (isMounted.current) console.error(e);
    }
  };

  const saveMetadata = async () => {
    if (!editingStudent) return;
    setSavingMetadata(true);
    try {
    const reportSlug = selectedReportType.replace(/\s+/g, "");
    const numSuffix = ["Class Assessment Task (CAT)", "Trial Test", "Mock Exams"].includes(selectedReportType) ? selectedReportNumber : "";
    const reportId =
      `${editingStudent.studentId}_${selectedYear}_${term}_${reportSlug}${numSuffix}`.replace(
        /\//g,
        "-",
      );
      const existingSnap = await getDoc(doc(db, "student-reports", reportId));
      const existingStatus = (existingSnap.exists() && (existingSnap.data() as any).status) ? (existingSnap.data() as any).status : "approved";

      await setDoc(
        doc(db, "student-reports", reportId),
        {
          studentId: editingStudent.studentId,
          studentName: editingStudent.fullName,
          academicYear: selectedYear,
          term: term,
          reportType: selectedReportType,
          classId: selectedClassId,
          assessment: {
            conduct: mConduct,
            attitude: mAttitude,
            interest: mInterest,
          },
          promotedTo: mPromotedTo,
          nextTermBegins: mNextTermBegins,
          adminRemarks: mAdminRemarks,
          teacherRemarks: mTeacherRemarks,
          status: existingStatus,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      // Notify parent of terminal report update
      try {
        const studentDoc = await getDoc(doc(db, "users", editingStudent.studentId));
        if (studentDoc.exists()) {
          const sData = studentDoc.data();
          const parentUids = sData.parentUids;
          if (Array.isArray(parentUids) && parentUids.length > 0) {
            parentUids.forEach(parentId => {
              sendNotification({
                recipientId: parentId,
                senderId: appUser?.uid || "admin",
                senderName: appUser?.displayName || "School Admin",
                type: "score",
                title: "New Exam Report Available 📊",
                body: `${editingStudent.fullName}'s ${selectedReportType} report (${term}, ${selectedYear}) has been updated with conduct & remarks.`,
                data: {
                  studentId: editingStudent.studentId,
                  classId: selectedClassId,
                  academicYear: selectedYear,
                  term,
                  reportType: selectedReportType
                }
              });
            });
          }
        }
      } catch (notifErr) {
        console.error("Error sending terminal report notification:", notifErr);
      }

      if (isMounted.current) {
        setMetadataModalVisible(false);
        showToast({
          message: "Terminal metadata saved for " + editingStudent.fullName,
          type: "success",
        });
      }
    } catch (e) {
      if (isMounted.current) {
        console.error(e);
        showToast({ message: "Failed to save metadata.", type: "error" });
      }
    } finally {
      if (isMounted.current) {
        setSavingMetadata(false);
      }
    }
  };

  const performBulkUpdate = async () => {
    if (studentScores.length === 0) return;
    setListLoading(true);
    try {
      const batch = writeBatch(db);
      for (const student of studentScores) {
        const reportSlug = selectedReportType.replace(/\s+/g, "");
        const numSuffix = ["Class Assessment Task (CAT)", "Trial Test", "Mock Exams"].includes(selectedReportType) ? selectedReportNumber : "";
        const reportId =
          `${student.studentId}_${selectedYear}_${term}_${reportSlug}${numSuffix}`.replace(
            /\//g,
            "-",
          );

        // Fetch existing report to see if we should preserve existing remarks
        const reportRef = doc(db, "student-reports", reportId);
        const reportSnap = await getDoc(reportRef);
        const existingData = reportSnap.exists() ? reportSnap.data() : {};

        const agg = student.aggregate || 54;
        const autoAdminRemarks = getAutoRemarks(agg, false, (student as any).subjects);
        const autoTeacherRemarks = getAutoRemarks(agg, true, (student as any).subjects);

        const existingStatus = (existingData as any).status || "approved";

        batch.set(
          reportRef,
          {
            nextTermBegins: globalNextTermBegins,
            promotedTo: globalPromotedTo || mPromotedTo,
            adminRemarks: existingData.adminRemarks || autoAdminRemarks,
            teacherRemarks: existingData.teacherRemarks || autoTeacherRemarks,
            status: existingStatus,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      }
      await batch.commit();
      showToast({
        message: "Settings applied to all students.",
        type: "success",
      });
    } catch (e) {
      console.error(e);
      showToast({
        message: "Bulk update failed.",
        type: "error",
      });
    } finally {
      setListLoading(false);
    }
  };

  const handleBulkUpdate = () => {
    if (Platform.OS === "web") {
      if (
        window.confirm(
          "This will apply 'Next Term Begins' and 'Promoted To' values to ALL students. Remarks will be auto-generated for those without existing ones. Continue?",
        )
      ) {
        performBulkUpdate();
      }
    } else {
      Alert.alert(
        "Bulk Update",
        "This will apply 'Next Term Begins' and 'Promoted To' values to ALL students. Remarks will be auto-generated for those without existing ones. Continue?",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Apply to All",
            onPress: performBulkUpdate,
          },
        ],
      );
    }
  };

  const recalculateRankings = async () => {
    if (!selectedClassId || !selectedYear || !term) {
      return showToast({
        message: "Please select Class, Year and Term first.",
        type: "error",
      });
    }

    const performRecalculate = async () => {
      setRecalculating(true);
      try {
        const isNumbered = ["Class Assessment Task (CAT)", "Trial Test", "Mock Exams"].includes(selectedReportType);
        const qAll = query(
          collection(db, "academicRecords"),
          where("classId", "==", selectedClassId),
          where("academicYear", "==", selectedYear),
          where("term", "==", term),
          where("reportType", "==", selectedReportType),
          where("status", "in", ["approved", "partially_approved"]),
        );

        const allSnap = await getDocsFromServer(qAll);
        const matchingDocs = allSnap.docs.filter((d) => {
          const data = d.data() as any;
          if (isNumbered) {
            const docNum = Number(data.reportNumber || 1);
            return docNum === Number(selectedReportNumber || 1);
          }
          return true;
        });

        if (matchingDocs.length === 0) {
          showToast({
            message: "No approved records found to recalculate.",
            type: "info",
          });
          setRecalculating(false);
          return;
        }

        const batch = writeBatch(db);
        const studentTotals: Record<string, number> = {};
        const studentNames: Record<string, string> = {};
        let opCount = 0;
        let batches = [writeBatch(db)];
        let currentBatch = batches[0];

        const addOp = () => {
          opCount++;
          if (opCount >= 450) {
            currentBatch = writeBatch(db);
            batches.push(currentBatch);
            opCount = 0;
          }
        };

        // 0. Fetch all summaries for this class/year/term to allow score recovery
        const summaryYearSlug = selectedYear.replace(/\//g, "_");
        const termSlug = term.replace(/\s+/g, "");
        const summarySnap = await getDocsFromServer(
          query(
            collection(db, "academicRecordsSummary"),
            where("classId", "==", selectedClassId),
            where("academicYear", "==", selectedYear),
            where("term", "==", term),
          ),
        );
        const summaryMap = new Map<string, any>();
        summarySnap.docs.forEach((sd) => summaryMap.set(sd.data().studentId, sd.data().scores || {}));

        // 1. Process each subject record for subject-level ranking & summary
        matchingDocs.forEach((subjectDoc) => {
          const data = subjectDoc.data();
          const students = Array.isArray(data.students) ? data.students : [];
          const subjectName = data.subject || "Unknown";
          const subSlug = subjectName.replace(/\s+/g, "_");
          const typeKey = selectedReportType.replace(/\s+/g, "");
          const reportSuffix = ["Class Assessment Task (CAT)", "Trial Test", "Mock Exams"].includes(selectedReportType) ? selectedReportNumber : "";
          const subjectKey = `${subSlug}_${typeKey}${reportSuffix}`;

          // Pre-process scores: if finalScore is 0, try to recover from summary
          const recoveredStudents = students.map((s: any) => {
            const currentTotal = parseFloat(s.finalScore) || 0;
            if (currentTotal === 0) {
              const studentSummary = summaryMap.get(s.studentId) || {};
              const recovered = studentSummary[subjectKey] || studentSummary[subSlug] || studentSummary[subjectName];
              if (recovered && (parseFloat(recovered.finalScore) || 0) > 0) {
                return {
                  ...s,
                  finalScore: String(recovered.finalScore),
                  classScore: String(recovered.classScore || s.classScore || "0"),
                  exam50: String(recovered.exam50 || recovered.examsMark || s.exam50 || "0"),
                  grade: String(recovered.grade || getGradeDetails(parseFloat(recovered.finalScore), Number(recovered.maxScore || s.maxScore || 100)).grade),
                };
              }
            }
            return s;
          });

          const subjectScoresList = recoveredStudents.map((s: any) => ({
            id: s.studentId,
            total: parseFloat(s.finalScore) || 0,
          }));

          const updatedStudents = recoveredStudents.map((s: any) => {
            const rankInfo = calculateCompetitionRanking(
              subjectScoresList,
              s.studentId,
            );
            const posStr = `${rankInfo.rank}/${rankInfo.total}`;

            // Track for overall rank
            studentTotals[s.studentId] =
              (studentTotals[s.studentId] || 0) +
              (parseFloat(s.finalScore) || 0);
            if (!studentNames[s.studentId])
              studentNames[s.studentId] = s.fullName;

            // Update Summary doc too
            const summaryId = `${s.studentId}_${summaryYearSlug}_${termSlug}`;
            const summaryRef = doc(db, "academicRecordsSummary", summaryId);

            currentBatch.set(
              summaryRef,
              {
                studentId: s.studentId,
                classId: selectedClassId,
                academicYear: selectedYear,
                term: term,
                scores: {
                  [subjectKey]: {
                    finalScore: parseFloat(s.finalScore) || 0,
                    grade: s.grade,
                    position: posStr,
                    reportType: selectedReportType,
                    lastUpdated: serverTimestamp(),
                  },
                },
              },
              { merge: true },
            );
            addOp();

            return { ...s, position: posStr };
          });

          currentBatch.update(subjectDoc.ref, { students: updatedStudents });
          addOp();
        });

        // 2. Process Overall Rankings
        const overallRankData = Object.entries(studentTotals).map(
          ([id, total]) => ({
            id,
            total,
          }),
        );

        overallRankData.forEach((item) => {
          const rankInfo = calculateCompetitionRanking(overallRankData, item.id);
          const reportSlug = selectedReportType.replace(/\s+/g, "");
          const numSuffix = ["Class Assessment Task (CAT)", "Trial Test", "Mock Exams"].includes(selectedReportType) ? selectedReportNumber : "";
          const reportId =
            `${item.id}_${selectedYear}_${term}_${reportSlug}${numSuffix}`.replace(
              /\//g,
              "-",
            );

          currentBatch.set(
            doc(db, "student-reports", reportId),
            {
              overallPosition: `${rankInfo.rank}/${rankInfo.total}`,
              totalScore: item.total,
              studentId: item.id,
              studentName: studentNames[item.id],
              classId: selectedClassId,
              academicYear: selectedYear,
              term,
              reportType: selectedReportType,
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          );
          addOp();
        });

        await Promise.all(batches.map(b => b.commit()));
        showToast({
          message: "All class rankings successfully recalculated.",
          type: "success",
        });
        if (selectedSubject) loadData();
      } catch (e) {
        console.error("Recalculation error:", e);
        showToast({ message: "Failed to recalculate rankings.", type: "error" });
      } finally {
        setRecalculating(false);
      }
    };

    if (Platform.OS === "web") {
      if (
        window.confirm(
          "This will re-calculate both subject-level and overall positions for all approved records in this class and term. Continue?",
        )
      ) {
        performRecalculate();
      }
    } else {
      Alert.alert(
        "Recalculate Rankings",
        "This will re-calculate both subject-level and overall positions for all approved records in this class and term. Continue?",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Recalculate", onPress: performRecalculate },
        ],
      );
    }
  };

  return {
    loading,
    listLoading,
    fetchingSubjects,
    refreshing,
    savingMetadata,
    classes,
    availableSubjects,
    selectedClassId,
    setSelectedClassId,
    selectedYear,
    setSelectedYear,
    selectedSubject,
    setSelectedSubject,
    term,
    setTerm,
    selectedReportType,
    setSelectedReportType,
    selectedReportNumber,
    setSelectedReportNumber,
    studentScores,
    stats,
    hasSearched,
    metadataModalVisible,
    setMetadataModalVisible,
    editingStudent,
    mConduct,
    setConduct,
    mAttitude,
    setAttitude,
    mInterest,
    setInterest,
    mPromotedTo,
    setPromotedTo,
    mNextTermBegins,
    setNextTermBegins,
    showNextTermPicker,
    setShowNextTermPicker,
    mAdminRemarks,
    setAdminRemarks,
    mTeacherRemarks,
    setTeacherRemarks,
    loadData,
    onRefresh,
    handleEditMetadata,
    saveMetadata,
    handleBulkUpdate,
    recalculateRankings,
    recalculating,
    availableYears,
    acadConfig,
    primary,
    globalNextTermBegins,
    setGlobalNextTermBegins,
    globalPromotedTo,
    setGlobalPromotedTo,
    showGlobalNextTermPicker,
    setShowGlobalNextTermPicker
  };
}
