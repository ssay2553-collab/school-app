import Constants from "expo-constants";
import { useLocalSearchParams } from "expo-router";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    getDocsFromServer,
    query,
    where,
} from "firebase/firestore";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "react-native";
import { SCHOOL_CONFIG } from "../../constants/Config";
import { getSchoolLogo } from "../../constants/Logos";
import { getSchoolSignature } from "../../constants/Signatures";
import { COLORS } from "../../constants/theme";
import { db } from "../../firebaseConfig";
import {
    calculateCompetitionRanking,
    calculatePerformanceFromList,
    calculateStudentTotalScore,
    getAutoRemarks,
    getGradeDetails,
} from "../../lib/classHelpers";
import { isApprovedAcademicRecordStatus } from "../../utils/academicRecordStatus";
import { generateAcademicReportPDF } from "../../utils/pdfGenerator";
import { useAcademicConfig } from "../useAcademicConfig";

export type ReportType =
  | "End of Term"
  | "Mid-Term"
  | "Mock Exams"
  | "Class Assessment Task (CAT)"
  | "Trial Test";

interface UseAcademicRecordDetailsProps {
  studentId?: string;
  term?: string;
  classId?: string;
  academicYear?: string;
  reportType?: ReportType;
  reportNumber?: number;
}

export const useAcademicRecordDetails = (
  props?: UseAcademicRecordDetailsProps,
) => {
  const params = useLocalSearchParams();

  const studentId = props?.studentId || (params.studentId as string);
  const termState = props?.term || (params.term as string);
  const classIdState = props?.classId || (params.classId as string);
  const academicYearState =
    props?.academicYear || (params.academicYear as string);
  const reportType =
    props?.reportType || (params.reportType as ReportType) || "End of Term";
  const reportNumber =
    props?.reportNumber || parseInt(params.reportNumber as string) || 1;

  const isFullReport = reportType === "End of Term";

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [studentName, setStudentName] = useState("");
  const [className, setClassName] = useState("");
  const [subjectsData, setSubjectsData] = useState<any[]>([]);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const [adminRemarks, setAdminRemarks] = useState("");
  const [teacherRemarks, setTeacherRemarks] = useState("");
  const [conduct, setConduct] = useState("Excellent");
  const [attitude, setAttitude] = useState("Very Positive");
  const [interest, setInterest] = useState("High");
  const [promotedTo, setPromotedTo] = useState("");
  const [nextTermBegins, setNextTermBegins] = useState("");
  const [attendance, setAttendance] = useState("");

  const [isPreschool, setIsPreschool] = useState(false);
  const [preschoolAssessments, setPreschoolAssessments] = useState<any>(null);
  const [physicalDev, setPhysicalDev] = useState<any>(null);
  const [activeClassId, setActiveClassId] = useState(classIdState);
  const [reportStatus, setReportStatus] = useState("pending");
  const [isReportApproved, setIsReportApproved] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [termBalance, setTermBalance] = useState<number | null>(null);
  const [studentPhoto, setStudentPhoto] = useState<string | null>(null);
  const [previousSubjectsData, setPreviousSubjectsData] = useState<any[]>([]);

  const schoolId = (
    Constants.expoConfig?.extra?.schoolId || "afahjoy"
  ).toLowerCase();
  const schoolLogo = getSchoolLogo(schoolId);
  const defaultSchoolSig = getSchoolSignature(schoolId);
  const primary = SCHOOL_CONFIG.primaryColor || COLORS.primary;

  const [adminSig, setAdminSig] = useState(defaultSchoolSig);
  const [overallPosition, setOverallPosition] = useState<string>("-");

  const acadConfig = useAcademicConfig();

  const fetchAllData = async (isManualRefresh = false) => {
    if (!studentId || !termState || !academicYearState) return;
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);

    // Reset states before fetching new data
    setStudentName("");
    setSubjectsData([]);
    setAdminRemarks("");
    setTeacherRemarks("");
    setConduct("Excellent");
    setAttitude("Very Positive");
    setInterest("High");
    setPromotedTo("");
    setNextTermBegins("");
    setAttendance("");
    setOverallPosition("-");
    setTermBalance(null);

    try {
      let studentPhotoVal = null;
      try {
        const userSnap = await getDoc(doc(db, "users", studentId));
        if (userSnap.exists()) {
          const uData = userSnap.data() as any;
          studentPhotoVal = uData.profile?.profileImage || uData.profileImage || null;
        }
      } catch (e) {
        console.error("Error fetching student photo:", e);
      }
      if (isMounted.current) {
        setStudentPhoto(studentPhotoVal);
      }

      // 1. Fetch Fee Status for this specific term
      const yearSlug = academicYearState.replace(/\//g, "-");
      const termSlug = termState.replace(/\s+/g, "");
      const feeRecordId = `${studentId}_${yearSlug}_${termSlug}`;
      try {
        const feeSnap = await getDoc(doc(db, "studentFeeRecords", feeRecordId));
        if (feeSnap.exists()) {
          setTermBalance(feeSnap.data().balance || 0);
        } else {
          // If no record exists for this term, we assume 0 specific debt for this term,
          // but we might want to check the profile's wallet balance as a fallback
          // or just allow it since the user asked for "term specific".
          setTermBalance(0);
        }
      } catch (feeErr) {
        console.error("Error fetching term balance:", feeErr);
        setTermBalance(0);
      }

      // 2. Fetch Academic Scores (Historical safe - query by studentId)
      const qScores = query(
        collection(db, "academicRecords"),
        where("studentIds", "array-contains", studentId),
        where("academicYear", "==", academicYearState),
        where("term", "==", termState),
        where("reportType", "==", reportType),
      );

      let rawScoresSnap = await getDocsFromServer(qScores);

      // Fallback: If studentIds query returns 0 docs (e.g. legacy records or missing studentIds array), query by classId
      if (rawScoresSnap.empty && classIdState) {
        try {
          const qFallback = query(
            collection(db, "academicRecords"),
            where("classId", "==", classIdState),
            where("academicYear", "==", academicYearState),
            where("term", "==", termState),
            where("reportType", "==", reportType),
          );
          rawScoresSnap = await getDocsFromServer(qFallback);
        } catch (e) {
          console.error("Fallback scores query error:", e);
        }
      }

      const isNumbered = ["Class Assessment Task (CAT)", "Trial Test", "Mock Exams"].includes(
        reportType,
      );
      const scoresDocs = rawScoresSnap.docs.filter((d) => {
        const data = d.data() as any;
        if (isNumbered) {
          const docNum = Number(data.reportNumber || 1);
          return docNum === Number(reportNumber || 1);
        }
        return true;
      });

      // Resolve historical classId from records
      let effectiveClassId = "";
      scoresDocs.forEach((d) => {
        if (!effectiveClassId) effectiveClassId = (d.data() as any).classId;
      });

      if (!effectiveClassId) effectiveClassId = classIdState;

      const reportSlug = reportType.replace(/\s+/g, "");
      const numSuffix = ["Class Assessment Task (CAT)", "Trial Test", "Mock Exams"].includes(
        reportType,
      )
        ? reportNumber
        : "";
      const reportId =
        `${studentId}_${academicYearState}_${termState}_${reportSlug}${numSuffix}`.replace(
          /\//g,
          "-",
        );

      // 2. Fetch Report Metadata (Resolves overrides and historical classId)
      let r: any = null;
      try {
        const reportSnap = await getDoc(doc(db, "student-reports", reportId));
        if (reportSnap.exists()) {
          r = reportSnap.data();
          if (r.classId) effectiveClassId = r.classId;
        } else {
          // Fallback to summary for classId if report doc doesn't exist
          const summaryId = `${studentId}_${academicYearState.replace(/\//g, "_")}_${termState.replace(/\s+/g, "")}`;
          const summarySnap = await getDoc(
            doc(db, "academicRecordsSummary", summaryId),
          );
          if (summarySnap.exists()) {
            effectiveClassId = summarySnap.data().classId || effectiveClassId;
          }
        }
      } catch (e) {
        // If permission denied (common for parents on unapproved reports), continue with defaults
      }

      if (isMounted.current) {
        setActiveClassId(effectiveClassId);
      }

      const resultsMap = new Map();
      let nameFound = "";
      let studentHasScores = false;
      let allStudentScoresApproved = scoresDocs.length > 0;

      scoresDocs.forEach((d) => {
        const data = d.data() as any;
        const subjectName = data.subject;
        if (!subjectName) return;

        const studentsList = Array.isArray(data.students) ? data.students : [];
        const studentEntry = studentsList.find(
          (s: any) => s.studentId === studentId,
        );

        if (studentEntry) {
          studentHasScores = true;
          const isEntryApproved =
            isApprovedAcademicRecordStatus(studentEntry.status) ||
            isApprovedAcademicRecordStatus(data.status);

          if (!isEntryApproved) {
            allStudentScoresApproved = false;
          }

          if (!nameFound) nameFound = studentEntry.fullName;

          const subjectRankData = calculateCompetitionRanking(
            studentsList.map((s: any) => ({
              id: s.studentId,
              total: calculateStudentTotalScore(s, reportType),
            })),
            studentId,
          );
          const posInSub = subjectRankData.rank;

          const scoreValue = calculateStudentTotalScore(
            studentEntry,
            reportType,
          );

          const maxScore = Number(
            data.maxScore || studentEntry.maxScore || 100,
          );
          const gradeObj = getGradeDetails(scoreValue, maxScore);
          resultsMap.set(subjectName, {
            subject: subjectName,
            classScore: studentEntry.classScore || "-",
            examsScore:
              reportType === "End of Term"
                ? studentEntry.exam50 || 0
                : studentEntry.examsMark || 0,
            total: scoreValue,
            maxScore: maxScore,
            grade: gradeObj.grade,
            aggregate: gradeObj.aggregate,
            remark: gradeObj.remark,
            pos: posInSub,
          });
        }
      });

      if (isMounted.current) {
        setStudentName(nameFound);
        const finalSubjects = Array.from(resultsMap.values());
        setSubjectsData(finalSubjects);

        // Local Aggregate calculation for remarks
        const { aggregate: localAggregateInitial } =
          calculatePerformanceFromList(finalSubjects);
      }

      // Overall Position Calculation
      let computedPosition = "-";
      try {
        let allStudents: Record<string, { total: number }> = {};
        scoresDocs.forEach((d) => {
          const students = Array.isArray(d.data().students)
            ? d.data().students
            : [];
          const typeKey = reportType.replace(/\s+/g, "");
          const reportSuffix = [
            "Class Assessment Task (CAT)",
            "Trial Test",
          ].includes(reportType)
            ? reportNumber
            : "";
          const typeMatchKey = `${typeKey}${reportSuffix}`;

          students.forEach((s: any) => {
            if (!allStudents[s.studentId])
              allStudents[s.studentId] = { total: 0 };
            allStudents[s.studentId].total += calculateStudentTotalScore(
              s,
              reportType,
            );
          });
        });
        const rankedData = Object.entries(allStudents).map(
          ([id, data]: any) => ({ id, total: data.total }),
        );
        const overallRankInfo = calculateCompetitionRanking(
          rankedData,
          studentId,
        );
        if (overallRankInfo.rank > 0)
          computedPosition = `${overallRankInfo.rank}/${overallRankInfo.total}`;
      } catch (e) {
        console.error("Error calculating overall position:", e);
      }

      if (isMounted.current) {
        setOverallPosition(computedPosition);
      }

      // Fetch class details
      let currentIsPreschool = false;
      try {
        const classDoc = await getDoc(doc(db, "classes", effectiveClassId));
        if (classDoc.exists()) {
          const classData: any = classDoc.data();
          if (isMounted.current) {
            setClassName(classData.className || classData.name || classIdState);
          }
          const n = (classData.name || "").toUpperCase();
          currentIsPreschool =
            n.includes("CRECHE") ||
            n.includes("NURSERY") ||
            n.includes("KG") ||
            n.includes("KINDERGARTEN") ||
            n.includes("TODDLER") ||
            n.includes("PLAYGROUND") ||
            ["CLASS A", "CLASS B", "LEVEL A", "LEVEL B"].includes(n) ||
            (classData.department || "").toLowerCase() === "pre-school";
          if (isMounted.current) {
            setIsPreschool(currentIsPreschool);
          }
        } else {
          if (isMounted.current) {
            setClassName(classIdState);
          }
        }
      } catch (e) {
        if (isMounted.current) {
          setClassName(classIdState);
        }
      }

      // Local Aggregate calculation for remarks
      const { aggregate: localAggregate } = calculatePerformanceFromList(
        Array.from(resultsMap.values()),
        currentIsPreschool,
      );

      // Use bundled local school signature asset (Removed Firestore fetch to ensure reliability)
      if (isMounted.current) {
        setAdminSig(defaultSchoolSig);
      }

      if (isFullReport) {
        const yearSlug = academicYearState.replace(/\//g, "-");
        const termSlug = termState.replace(/\s+/g, "");
        const behDocId = `behavioral_${effectiveClassId}_${yearSlug}_${termSlug}`;
        let behSnap = await getDoc(doc(db, "behavioralRecords", behDocId));

        if (!behSnap.exists() && classIdState && classIdState !== effectiveClassId) {
          const behDocId2 = `behavioral_${classIdState}_${yearSlug}_${termSlug}`;
          behSnap = await getDoc(doc(db, "behavioralRecords", behDocId2));
        }

        let studentBeh: any = null;
        if (behSnap.exists()) {
          const behData = behSnap.data();
          studentBeh = (behData.students || []).find(
            (s: any) => s.studentId === studentId,
          );
        }

        // Deep Fallback: Query behavioralRecords by studentIds array if docId miss
        if (!studentBeh) {
          try {
            const qBehFallback = query(
              collection(db, "behavioralRecords"),
              where("studentIds", "array-contains", studentId),
              where("academicYear", "==", academicYearState),
              where("term", "==", termState),
            );
            const fallbackSnap = await getDocsFromServer(qBehFallback);
            if (!fallbackSnap.empty) {
              for (const d of fallbackSnap.docs) {
                const sItem = (d.data().students || []).find(
                  (s: any) => s.studentId === studentId,
                );
                if (sItem) {
                  studentBeh = sItem;
                  break;
                }
              }
            }
          } catch (err) {
            console.error("Fallback behavioral query error:", err);
          }
        }

        if (studentBeh && isMounted.current) {
          if (studentBeh.conduct) setConduct(studentBeh.conduct);
          if (studentBeh.attitude) setAttitude(studentBeh.attitude);
          if (studentBeh.interest) setInterest(studentBeh.interest);
          if (studentBeh.teacherRemarks) setTeacherRemarks(studentBeh.teacherRemarks);
          if (studentBeh.promotedTo) setPromotedTo(studentBeh.promotedTo);
          if (studentBeh.attendance) setAttendance(studentBeh.attendance);
          if (studentBeh.assessments) setPreschoolAssessments(studentBeh.assessments);
          if (studentBeh.physicalDev) setPhysicalDev(studentBeh.physicalDev);
        }

        // Attendance
        try {
          const qAtt = query(
            collection(db, "attendance"),
            where("classId", "==", effectiveClassId),
            where("academicYear", "==", academicYearState),
            where("term", "==", termState),
          );
          const attSnap = await getDocs(qAtt);
          if (!attSnap.empty) {
            let presentCount = 0;
            let totalDays = attSnap.docs.length;
            attSnap.docs.forEach((d) => {
              const dayData = d.data();
              if (dayData.students?.[studentId]?.status === "present")
                presentCount++;
            });
            if (isMounted.current) {
              setAttendance(`${presentCount} / ${totalDays}`);
            }
          }
        } catch (e) {}
      }

      // Determine final report approval status
      const isStudentApproved = studentHasScores && allStudentScoresApproved;
      let finalReportApproved = false;
      let finalReportStatus = "pending";

      if (isApprovedAcademicRecordStatus(r?.status)) {
        finalReportApproved = true;
        finalReportStatus = r.status;
      } else if (r?.status === "rejected") {
        finalReportApproved = false;
        finalReportStatus = "rejected";
      } else if (isStudentApproved) {
        finalReportApproved = true;
        finalReportStatus = "approved";
      } else {
        finalReportApproved = false;
        finalReportStatus = r?.status || "pending";
      }

      // 3. Fetch previous report for trend comparison
      let prevSubjects: any[] = [];
      try {
        const qPrev = query(
          collection(db, "student-reports"),
          where("studentId", "==", studentId),
          where("status", "in", ["approved", "partially_approved"]),
        );
        const prevSnap = await getDocs(qPrev);
        if (!prevSnap.empty) {
          const pastReports = prevSnap.docs
            .map((docSnap) => ({ id: docSnap.id, ...(docSnap.data() as any) }))
            .filter((p) => p.id !== reportId && Array.isArray(p.subjectsData) && p.subjectsData.length > 0);

          pastReports.sort((a, b) => {
            if (a.academicYear !== b.academicYear)
              return b.academicYear.localeCompare(a.academicYear);
            if (a.term !== b.term) return b.term.localeCompare(a.term);
            return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
          });

          if (pastReports.length > 0) {
            prevSubjects = pastReports[0].subjectsData || [];
          }
        }
      } catch (prevErr) {
        console.log("Error fetching previous report for comparison:", prevErr);
      }

      if (isMounted.current) {
        setIsReportApproved(finalReportApproved);
        setReportStatus(finalReportStatus);
        setPreviousSubjectsData(prevSubjects);
      }

      const activeSubjects = subjectsData;

      if (r && isMounted.current) {
        // Respect overrides from student-reports (Works for ALL report types)
        if (r.overallPosition) setOverallPosition(r.overallPosition);

        if (isFullReport) {
          if (r.promotedTo) setPromotedTo(r.promotedTo);
          if (r.assessment?.conduct || r.conduct) {
            setConduct(r.assessment?.conduct || r.conduct);
          }
          if (r.assessment?.attitude || r.attitude) {
            setAttitude(r.assessment?.attitude || r.attitude);
          }
          if (r.assessment?.interest || r.interest) {
            setInterest(r.assessment?.interest || r.interest);
          }
        }

        if (r.adminRemarks) {
          setAdminRemarks(r.adminRemarks);
        } else {
          setAdminRemarks(getAutoRemarks(localAggregate, false, activeSubjects, prevSubjects));
        }

        if (isFullReport) {
          if (r.teacherRemarks) {
            setTeacherRemarks(r.teacherRemarks);
          } else if (!teacherRemarks) {
            setTeacherRemarks(getAutoRemarks(localAggregate, true, activeSubjects, prevSubjects));
          }

          if (r.nextTermBegins) {
            setNextTermBegins(r.nextTermBegins);
          } else if (acadConfig.nextTermBegins) {
            setNextTermBegins(acadConfig.nextTermBegins);
          }
        }
      } else if (isMounted.current) {
        // If report record doesn't exist, set auto remarks
        setAdminRemarks(getAutoRemarks(localAggregate, false, activeSubjects, prevSubjects));
        if (isFullReport) {
          if (!teacherRemarks) {
            setTeacherRemarks(getAutoRemarks(localAggregate, true, activeSubjects, prevSubjects));
          }
          if (acadConfig.nextTermBegins)
            setNextTermBegins(acadConfig.nextTermBegins);
        }
      }
    } catch (err) {
      if (isMounted.current) console.error("Error in fetchAllData:", err);
    } finally {
      if (isMounted.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  useEffect(() => {
    fetchAllData();
  }, [
    studentId,
    termState,
    classIdState,
    academicYearState,
    reportType,
    reportNumber,
    acadConfig.nextTermBegins,
  ]);

  const refresh = () => fetchAllData(true);

  const {
    trs: TRS,
    tas: TAS,
    aggregate: AGGREGATE,
  } = useMemo(
    () => calculatePerformanceFromList(subjectsData, isPreschool),
    [subjectsData, isPreschool],
  );

  const generatePDF = async () => {
    if (subjectsData.length === 0) {
      Alert.alert("No Data", "No records found.");
      return;
    }
    if (generating) return;
    setGenerating(true);

    try {
      // Generate PDF using the new native PDF generator
      await generateAcademicReportPDF(
        {
          studentName,
          className,
          academicYear: academicYearState,
          term: ["Class Assessment Task (CAT)", "Trial Test", "Mock Exams"].includes(
            reportType,
          )
            ? `${reportType === "Trial Test" ? "TEST" : reportType === "Mock Exams" ? "MOCK" : "CAT"} ${reportNumber}`
            : termState,
          overallPosition,
          attendance: attendance || "N/A",
          reportType: ["Class Assessment Task (CAT)", "Trial Test", "Mock Exams"].includes(
            reportType,
          )
            ? `${reportType === "Trial Test" ? "TEST" : reportType === "Mock Exams" ? "MOCK" : "CAT"} ${reportNumber}`
            : reportType,
          isFullReport,
          subjectsData,
          TRS,
          TAS,
          AGGREGATE,
          conduct,
          attitude,
          interest,
          teacherRemarks: teacherRemarks || "Satisfactory performance.",
          adminRemarks: adminRemarks || "Keep up the hard work.",
          nextTermBegins: nextTermBegins || "TBA",
          promotedTo,
          isPreschool,
          studentPhoto,
        },
        SCHOOL_CONFIG.fullName,
        SCHOOL_CONFIG.hotline,
        SCHOOL_CONFIG.email,
        SCHOOL_CONFIG.address,
        SCHOOL_CONFIG.motto,
        getSchoolLogo(SCHOOL_CONFIG.schoolId),
      );
    } catch (err) {
      console.error("PDF generation error:", err);
      Alert.alert("Error", "PDF generation failed");
    } finally {
      setGenerating(false);
    }
  };

  return {
    loading,
    generating,
    studentName,
    className,
    subjectsData,
    previousSubjectsData,
    adminRemarks,
    teacherRemarks,
    conduct,
    attitude,
    interest,
    promotedTo,
    nextTermBegins,
    attendance,
    adminSig,
    overallPosition,
    isPreschool,
    preschoolAssessments,
    physicalDev,
    primary,
    schoolLogo,
    isFullReport,
    TRS,
    TAS,
    AGGREGATE,
    generatePDF,
    classIdState: activeClassId,
    academicYearState,
    isReportApproved,
    reportStatus,
    refreshing,
    refresh,
    termBalance,
    studentPhoto,
  };
};
