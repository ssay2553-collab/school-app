import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { SCHOOL_CONFIG } from "../../../constants/Config";
import { SubjectDiagnosticsCard } from "./SubjectDiagnosticsCard";

interface Props {
  primary: string;
  studentName: string;
  className: string;
  classIdState: string;
  academicYearState: string;
  termState: string;
  overallPosition: string;
  attendance: string;
  subjectsData: any[];
  TRS: string | number;
  TAS: string | number;
  AGGREGATE: string | number;
  conduct: string;
  attitude: string;
  interest: string;
  teacherRemarks: string;
  adminRemarks: string;
  nextTermBegins: string;
  promotedTo: string;
  adminSig: any;
  isPreschool: boolean;
  preschoolAssessments?: Record<string, string>;
  physicalDev?: any;
  studentPhoto?: string | null;
  previousSubjectsData?: any[];
  isParentView?: boolean;
  onChatTeacher?: () => void;
  onViewTopics?: () => void;
}

export const EndOfTermPreview: React.FC<Props> = ({
  primary,
  studentName,
  className,
  classIdState,
  academicYearState,
  termState,
  overallPosition,
  attendance,
  subjectsData,
  TRS,
  TAS,
  AGGREGATE,
  conduct,
  attitude,
  interest,
  teacherRemarks,
  adminRemarks,
  nextTermBegins,
  promotedTo,
  adminSig,
  isPreschool,
  preschoolAssessments,
  physicalDev,
  studentPhoto,
  previousSubjectsData,
  isParentView,
  onChatTeacher,
  onViewTopics,
}) => {
  return (
    <View>
      <View style={styles.reportTitleContainer}>
        <Text style={styles.reportTitleText}>TERMINAL PROGRESS REPORT</Text>
      </View>

      <View style={{ flexDirection: "row", marginBottom: 20, gap: 10 }}>
        {studentPhoto ? (
          <View style={{ width: 75, height: 90, borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 4, overflow: "hidden", backgroundColor: "#F8FAFC", justifyContent: "center", alignItems: "center" }}>
            <Image source={{ uri: studentPhoto }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
          </View>
        ) : null}
        <View style={[styles.paperInfoGrid, { flex: 1, marginBottom: 0 }]}>
        {[
          { label: "STUDENT NAME", value: studentName },
          { label: "CLASS / GRADE", value: className || classIdState },
          { label: "ACADEMIC YEAR", value: academicYearState },
          { label: "TERM / PERIOD", value: termState },
          { label: "OVERALL POSITION", value: overallPosition, highlight: true },
          { label: "ATTENDANCE", value: attendance || "N/A" },
        ].map((item, idx) => (
          <View key={idx} style={styles.paperInfoItem}>
            <View style={styles.paperInfoLabelContainer}>
              <Text style={styles.paperInfoLabel}>{item.label}</Text>
            </View>
            <View style={styles.paperInfoValueContainer}>
              <Text style={[styles.paperInfoValue, item.highlight && { color: "#e11d48", fontWeight: "900" }]}>
                {(item.value || "N/A").toUpperCase()}
              </Text>
            </View>
          </View>
        ))}
      </View>
      </View>

      <View style={styles.paperTable}>
        <View style={[styles.paperTableHeader, { backgroundColor: primary }]}>
          <Text style={[styles.paperHeaderCell, { flex: 2, textAlign: "left" }]}>SUBJECT</Text>
          <Text style={styles.paperHeaderCell}>CLS</Text>
          <Text style={styles.paperHeaderCell}>EXM</Text>
          <Text style={styles.paperHeaderCell}>TOT</Text>
          <Text style={styles.paperHeaderCell}>GRD</Text>
          <Text style={[styles.paperHeaderCell, { flex: 1.5 }]}>REMARK</Text>
        </View>
        {!subjectsData || subjectsData.length === 0 ? (
          <View style={{ padding: 20, alignItems: "center" }}><Text style={{ color: "#94A3B8" }}>No records found</Text></View>
        ) : (
          subjectsData.map((s, i) => (
            <View key={i} style={[styles.paperTableRow, i % 2 !== 0 && { backgroundColor: "#F8FAFC" }]}>
              <Text style={[styles.paperCell, { flex: 2, textAlign: "left", fontWeight: "800" }]}>{s.subject}</Text>
              <Text style={styles.paperCell}>{isNaN(Number(s.classScore)) ? s.classScore : Number(s.classScore).toFixed(0)}</Text>
              <Text style={styles.paperCell}>{isNaN(Number(s.examsScore)) ? s.examsScore : Number(s.examsScore).toFixed(0)}</Text>
              <Text style={[styles.paperCell, { fontWeight: "900", color: primary }]}>
                {isNaN(Number(s.total)) ? s.total : Number(s.total).toFixed(1)}
              </Text>
              <Text style={[styles.paperCell, { fontWeight: "700" }]}>{s.grade}</Text>
              <Text style={[styles.paperCell, { flex: 1.5, fontSize: 8 }]}>{s.remark}</Text>
            </View>
          ))
        )}
      </View>

      <View style={styles.paperSummaryRow}>
        <View style={styles.summaryContainer}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>TOTAL RAW SCORE</Text>
            <Text style={styles.summaryValue}>{TRS}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>TOTAL AGGREGATE SCORE</Text>
            <Text style={styles.summaryValue}>{TAS}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>OVERALL AGGREGATE</Text>
            <Text style={[styles.summaryValue, { color: "#e11d48" }]}>{AGGREGATE}</Text>
          </View>
        </View>
      </View>

      {isPreschool && preschoolAssessments && (
        <View style={styles.paperRemarksSection}>
          <View style={styles.remarksBox}>
            <View style={styles.remarksHeader}>
              <Text style={styles.remarksHeaderTitle}>DEVELOPMENTAL & SKILLS ASSESSMENT</Text>
            </View>
            <View style={[styles.behaviorGrid, { flexWrap: 'wrap', gap: 10 }]}>
              {Object.entries(preschoolAssessments).map(([skill, rating], idx) => (
                <View key={idx} style={{ width: '47%', borderBottomWidth: 0.5, borderBottomColor: '#F1F5F9', paddingVertical: 4, flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={[styles.behaviorLabel, { marginBottom: 0, fontSize: 6 }]}>{skill.toUpperCase()}</Text>
                  <Text style={[styles.behaviorValue, { color: primary, fontSize: 8 }]}>{String(rating).toUpperCase()}</Text>
                </View>
              ))}
            </View>
          </View>

          {physicalDev && (
            <View style={styles.remarksBox}>
              <View style={styles.remarksHeader}>
                <Text style={styles.remarksHeaderTitle}>PHYSICAL DEVELOPMENT</Text>
              </View>
              <View style={styles.behaviorGrid}>
                <View style={styles.behaviorItem}>
                  <Text style={styles.behaviorLabel}>HEIGHT (CM)</Text>
                  <Text style={styles.behaviorValue}>{physicalDev.height || "-"}</Text>
                </View>
                <View style={styles.behaviorItem}>
                  <Text style={styles.behaviorLabel}>WEIGHT (KG)</Text>
                  <Text style={styles.behaviorValue}>{physicalDev.weight || "-"}</Text>
                </View>
              </View>
            </View>
          )}
        </View>
      )}

      <View style={styles.paperRemarksSection}>
        {!isPreschool && (
          <View style={styles.remarksBox}>
            <View style={styles.remarksHeader}>
              <Text style={styles.remarksHeaderTitle}>BEHAVIORAL RATINGS</Text>
            </View>
            <View style={styles.behaviorGrid}>
              <View style={styles.behaviorItem}>
                <Text style={styles.behaviorLabel}>CONDUCT</Text>
                <Text style={styles.behaviorValue}>{(conduct || "GOOD").toUpperCase()}</Text>
              </View>
              <View style={styles.behaviorItem}>
                <Text style={styles.behaviorLabel}>ATTITUDE</Text>
                <Text style={styles.behaviorValue}>{(attitude || "POSITIVE").toUpperCase()}</Text>
              </View>
              <View style={styles.behaviorItem}>
                <Text style={styles.behaviorLabel}>INTEREST</Text>
                <Text style={styles.behaviorValue}>{(interest || "N/A").toUpperCase()}</Text>
              </View>
            </View>
          </View>
        )}

        <SubjectDiagnosticsCard
          subjectsData={subjectsData}
          previousSubjectsData={previousSubjectsData}
          primary={primary}
          isParentView={isParentView}
          onChatTeacher={onChatTeacher}
          onViewTopics={onViewTopics}
        />

        <View style={styles.remarksBox}>
          <View style={styles.remarksHeader}>
            <Text style={styles.remarksHeaderTitle}>TEACHER'S REMARKS</Text>
          </View>
          <Text style={styles.remarksText}>{teacherRemarks || "SATISFACTORY PERFORMANCE."}</Text>
        </View>

        <View style={styles.remarksBox}>
          <View style={styles.remarksHeader}>
            <Text style={styles.remarksHeaderTitle}>ADMINISTRATIVE REMARKS</Text>
          </View>
          <Text style={styles.remarksText}>{adminRemarks || "KEEP UP THE HARD WORK."}</Text>
        </View>

        <View style={styles.statusBox}>
          <View style={styles.statusItem}>
            <Text style={styles.statusLabel}>NEXT TERM BEGINS:</Text>
            <Text style={styles.statusValue}>{(nextTermBegins || "TBA").toUpperCase()}</Text>
          </View>
          {promotedTo ? (
            <View style={[styles.statusItem, { alignItems: "flex-end" }]}>
              <Text style={styles.statusLabel}>PROMOTED TO:</Text>
              <Text style={[styles.statusValue, { color: "#059669" }]}>{(promotedTo || "").toUpperCase()}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.paperSigRow}>
          <View style={styles.paperSigItem}>
            {adminSig ? (
              <Image source={typeof adminSig === "string" ? { uri: adminSig } : adminSig} style={styles.paperSigImg} />
            ) : (
              <View style={styles.paperSigSpace} />
            )}
            <View style={styles.paperSigLine} />
            <Text style={styles.paperSigLabel}>HEAD OF INSTITUTION / ADMIN</Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  reportTitleContainer: { backgroundColor: "#1E293B", paddingVertical: 8, alignItems: "center", marginBottom: 15 },
  reportTitleText: { color: "#fff", fontSize: 12, fontWeight: "900", letterSpacing: 1 },
  paperInfoGrid: { flexDirection: "row", flexWrap: "wrap", borderWidth: 1, borderColor: "#E2E8F0", marginBottom: 20, borderRadius: 4, overflow: "hidden" },
  paperInfoItem: { width: "33.33%", borderRightWidth: 1, borderBottomWidth: 1, borderColor: "#E2E8F0" },
  paperInfoLabelContainer: { backgroundColor: "#F8FAFC", paddingVertical: 4, paddingHorizontal: 8, borderBottomWidth: 1, borderColor: "#F1F5F9" },
  paperInfoLabel: { fontSize: 7, fontWeight: "900", color: "#64748B", letterSpacing: 0.5 },
  paperInfoValueContainer: { paddingVertical: 6, paddingHorizontal: 8, minHeight: 30, justifyContent: "center" },
  paperInfoValue: { fontSize: 10, fontWeight: "700", color: "#1E293B" },
  paperTable: { borderWidth: 1, borderColor: "#E2E8F0", marginBottom: 10, borderRadius: 4, overflow: "hidden" },
  paperTableHeader: { flexDirection: "row", backgroundColor: "#1E293B", borderBottomWidth: 1, borderColor: "#E2E8F0" },
  paperHeaderCell: { flex: 1, padding: 8, fontSize: 10, textAlign: "center", color: "#fff", fontWeight: "900" },
  paperTableRow: { flexDirection: "row", borderBottomWidth: 1, borderColor: "#F1F5F9" },
  paperCell: { flex: 1, padding: 8, fontSize: 10, textAlign: "center", color: "#475569" },
  paperSummaryRow: { marginBottom: 20 },
  summaryContainer: { flexDirection: "row", backgroundColor: "#F8FAFC", borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 6, padding: 10, justifyContent: "space-between" },
  summaryItem: { flex: 1, alignItems: "center" },
  summaryLabel: { fontSize: 8, fontWeight: "900", color: "#64748B", marginBottom: 2 },
  summaryValue: { fontSize: 14, fontWeight: "900", color: "#1E293B" },
  summaryDivider: { width: 1, height: "100%", backgroundColor: "#E2E8F0", marginHorizontal: 5 },
  paperRemarksSection: { paddingTop: 5, marginBottom: 15 },
  remarksBox: { marginBottom: 12, borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 4, overflow: "hidden" },
  remarksHeader: { backgroundColor: "#F8FAFC", paddingVertical: 4, paddingHorizontal: 8, borderBottomWidth: 1, borderColor: "#E2E8F0" },
  remarksHeaderTitle: { fontSize: 7, fontWeight: "900", color: "#64748B" },
  remarksText: { padding: 8, fontSize: 10, color: "#475569", fontStyle: "italic", lineHeight: 14 },
  behaviorGrid: { flexDirection: "row", padding: 8, gap: 15 },
  behaviorItem: { flex: 1 },
  behaviorLabel: { fontSize: 7, fontWeight: "900", color: "#94A3B8", marginBottom: 2 },
  behaviorValue: { fontSize: 10, fontWeight: "700", color: "#1E293B" },
  statusBox: { flexDirection: "row", justifyContent: "space-between", backgroundColor: "#F0FDFA", borderWidth: 1, borderColor: "#CCFBF1", padding: 10, borderRadius: 4, marginTop: 5 },
  statusItem: { flex: 1 },
  statusLabel: { fontSize: 7, fontWeight: "900", color: "#0D9488", marginBottom: 2 },
  statusValue: { fontSize: 10, fontWeight: "900", color: "#0F766E" },
  paperSigRow: { flexDirection: "row", justifyContent: "center", marginTop: 15 },
  paperSigItem: { width: 200, alignItems: "center" },
  paperSigImg: { width: "100%", height: 80, resizeMode: "contain", marginBottom: -5 },
  paperSigSpace: { height: 80 },
  paperSigLine: { width: "100%", height: 1, backgroundColor: "#1E293B", marginTop: 2, marginBottom: 4 },
  paperSigLabel: { fontSize: 7, fontWeight: "800", color: "#64748B" },
});
