import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import SVGIcon from "./SVGIcon";
import { SCHOOL_CONFIG } from "../constants/Config";
import { getSchoolLogo } from "../constants/Logos";
import { getSchoolSignature } from "../constants/Signatures";
import {
  StudentIDCardData,
  StudentIDCardOptions,
  getNumericStudentId,
  generateStudentQRData,
  StudentIDCardPDFGenerator,
} from "../utils/pdf/StudentIDCardPDFGenerator";
import { generateQRCodeDataUri } from "../utils/qrCodeGenerator";
import { SHADOWS } from "../constants/theme";

interface StudentIDCardPreviewProps {
  student: StudentIDCardData;
  options?: StudentIDCardOptions;
  onExportPDF?: () => void;
  onExportImage?: () => void;
  exporting?: boolean;
}

export function getImageSource(source: any): any {
  if (!source) return null;
  if (typeof source === "number") return source;
  if (typeof source === "string") return { uri: source };
  if (typeof source === "object") {
    if (typeof source.default === "string") return { uri: source.default };
    if (typeof source.default === "number") return source.default;
    if (source.default?.uri) return { uri: source.default.uri };
    if (source.uri) return source;
  }
  return source;
}

export const StudentIDCardPreview: React.FC<StudentIDCardPreviewProps> = ({
  student,
  options,
  onExportPDF,
  onExportImage,
  exporting = false,
}) => {
  const [activeTab, setActiveTab] = useState<"FRONT" | "BACK">("FRONT");
  const [internalExporting, setInternalExporting] = useState(false);
  const isExporting = exporting || internalExporting;

  const handleExportPDFAction = async () => {
    if (onExportPDF) {
      onExportPDF();
      return;
    }
    setInternalExporting(true);
    try {
      const generator = new StudentIDCardPDFGenerator(options);
      await generator.generateAndExportPDF([student]);
    } catch (err) {
      console.error("Export PDF error:", err);
    } finally {
      setInternalExporting(false);
    }
  };

  const handleExportImageAction = async () => {
    if (onExportImage) {
      onExportImage();
      return;
    }
    setInternalExporting(true);
    try {
      const generator = new StudentIDCardPDFGenerator(options);
      await generator.generateAndExportImage([student]);
    } catch (err) {
      console.error("Export Image error:", err);
    } finally {
      setInternalExporting(false);
    }
  };

  const schoolId = options?.schoolId || SCHOOL_CONFIG.schoolId || "eagles";
  const rawLogoAsset = options?.schoolLogo || getSchoolLogo(schoolId);
  const rawSignatureAsset = options?.signatureUrl || getSchoolSignature(schoolId);
  const logoSource = getImageSource(rawLogoAsset);
  const signatureSource = getImageSource(rawSignatureAsset);

  const schoolName =
    options?.schoolName || SCHOOL_CONFIG.fullName || SCHOOL_CONFIG.name || "EduEaz Academy";

  // FULLY DYNAMIC PER SCHOOL - No hardcoded colors
  const primaryColor =
    options?.primaryColor || SCHOOL_CONFIG.primaryColor || SCHOOL_CONFIG.brandPrimary || "#4C1D95";

  const rawSecondary = options?.secondaryColor || SCHOOL_CONFIG.secondaryColor;
  const secondaryColor =
    rawSecondary && rawSecondary !== primaryColor ? rawSecondary : primaryColor;

  const accentColor =
    (options as any)?.accentColor ||
    (SCHOOL_CONFIG as any).accentColor ||
    (SCHOOL_CONFIG as any).gold ||
    "#F59E0B";

  const accentLight =
    (options as any)?.accentLight || "#FEF3C7";

  const schoolHotline = options?.schoolHotline || SCHOOL_CONFIG.hotline || "+233 20 000 0000";
  const schoolEmail = options?.schoolEmail || SCHOOL_CONFIG.email || "info@edueaz.com";
  const schoolAddress = options?.schoolAddress || SCHOOL_CONFIG.address || "Accra, Ghana";
  const schoolMotto = options?.schoolMotto || SCHOOL_CONFIG.motto || "Dwen Hwe Kan";

  const numericStudentId = getNumericStudentId(student, schoolName);
  const academicYear = student.academicYear || options?.academicYear || "2026/2027";
  const className = student.className || "Unassigned";

  const photo =
    student.photoURL ||
    "https://ui-avatars.com/api/?name=" +
      encodeURIComponent(student.fullName) +
      "&background=4C1D95&color=fff&bold=true";

  const qrVitalText = generateStudentQRData(
    student,
    schoolName,
    schoolHotline,
    numericStudentId,
    academicYear
  );
  const qrUrl = generateQRCodeDataUri(qrVitalText);

  const SchoolLogo = ({ size = 48 }: { size?: number }) => (
    <View style={[styles.logoContainer, { width: size, height: size, borderRadius: size / 2, borderColor: accentColor }]}>
      {logoSource ? (
        <Image source={logoSource} style={{ width: size - 6, height: size - 6 }} resizeMode="contain" />
      ) : (
        <Text style={[styles.logoFallback, { color: primaryColor }]}>{schoolName.charAt(0)}</Text>
      )}
    </View>
  );

  const QRCode = ({ size = 52 }: { size?: number }) => (
    <View style={[styles.qrContainer, { width: size, height: size }]}>
      <Image source={{ uri: qrUrl }} style={styles.qrImage} resizeMode="contain" />
    </View>
  );

  /* ---------------- FRONT ---------------- */
  const renderFrontCard = () => (
    <View style={styles.idCard}>
      {/* Wave Header - Gradient using ONLY school colors */}
      <LinearGradient
        colors={[primaryColor, secondaryColor]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.waveHeader, { borderTopWidth: 2.5, borderTopColor: accentColor }]}
      >
        <View style={styles.topBar}>
          <SchoolLogo size={44} />
          <View style={styles.headerText}>
            <Text style={styles.schoolName} numberOfLines={2} adjustsFontSizeToFit>
              {schoolName.toUpperCase()}
            </Text>
            <Text style={styles.schoolSub}>OFFICIAL STUDENT IDENTIFICATION CARD</Text>
          </View>
        </View>
        <View style={styles.waveCurve} />
      </LinearGradient>

      {/* Body */}
      <View style={styles.frontBody}>
        <View style={styles.photoWrap}>
          <View style={[styles.photoFrame, { borderColor: accentColor, shadowColor: primaryColor }]}>
            <Image source={{ uri: photo }} style={styles.studentPhoto} resizeMode="cover" />
          </View>
          <View style={[styles.studentPill, { backgroundColor: primaryColor }]}>
            <Text style={styles.studentPillText}>STUDENT</Text>
          </View>
        </View>

        <View style={styles.details}>
          <Text style={styles.label}>FULL NAME</Text>
          <Text style={styles.studentName} numberOfLines={2} adjustsFontSizeToFit>
            {student.fullName.toUpperCase()}
          </Text>

          <View style={styles.detailRow}>
            <View style={styles.detailBox}>
              <Text style={styles.label}>STUDENT ID</Text>
              <Text style={[styles.detailValue, { color: primaryColor }]} numberOfLines={1}>{numericStudentId}</Text>
            </View>
            <View style={styles.detailBox}>
              <Text style={styles.label}>CLASS</Text>
              <Text style={styles.detailValue} numberOfLines={1}>{className}</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <View style={styles.detailBox}>
              <Text style={styles.label}>ACADEMIC YEAR</Text>
              <Text style={[styles.detailValue, { color: primaryColor }]} numberOfLines={1}>{academicYear}</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Footer - Gradient with QR professionally presented */}
      <LinearGradient
        colors={[primaryColor, secondaryColor]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.frontFooter, { borderTopColor: accentColor }]}
      >
        <View style={{ flex: 1 }}>
          <Text style={[styles.mottoLabel, { color: accentColor }]}>OUR MOTTO</Text>
          <Text style={styles.motto} numberOfLines={1}>"{schoolMotto}"</Text>
          <Text style={styles.footerSub}>{schoolName} • {schoolHotline}</Text>
        </View>
        <View style={styles.qrWrap}>
          <QRCode size={42} />
          <Text style={[styles.scanTextWhite, { color: accentColor }]}>SCAN TO VERIFY</Text>
        </View>
      </LinearGradient>
    </View>
  );

  /* ---------------- BACK ---------------- */
  const renderBackCard = () => (
    <View style={styles.idCard}>
      <LinearGradient
        colors={[primaryColor, secondaryColor]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.waveHeaderSmall}
      >
        <View style={styles.backTop}>
          <SchoolLogo size={38} />
          <View style={{ flex: 1 }}>
            <Text style={styles.backSchoolName} numberOfLines={1}>{schoolName.toUpperCase()}</Text>
            <Text style={styles.backSub}>STUDENT IDENTIFICATION CARD</Text>
          </View>
          <QRCode size={40} />
        </View>
        <View style={styles.waveCurve} />
      </LinearGradient>

      <View style={styles.backBody}>
        <View style={styles.backNameRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>CARD HOLDER</Text>
            <Text style={styles.backName} numberOfLines={1}>{student.fullName.toUpperCase()}</Text>
            <Text style={[styles.backId, { color: primaryColor }]}>ID: {numericStudentId} • {className} • {academicYear}</Text>
          </View>
          <View style={[styles.yearBadge, { backgroundColor: primaryColor }]}>
            <Text style={styles.yearBadgeText}>{academicYear}</Text>
          </View>
        </View>

        <View style={styles.infoGrid}>
          <View style={[styles.infoCard, { borderColor: accentLight }]}>
            <Text style={[styles.sectionTitle, { color: primaryColor }]}>EMERGENCY CONTACT</Text>
            <Text style={styles.contactName}>{student.parentName || "Parent / Guardian"}</Text>
            <Text style={styles.contactValue}>{student.parentPhone || "Contact unavailable"}</Text>
          </View>
          <View style={[styles.infoCard, { borderColor: accentLight }]}>
            <Text style={[styles.sectionTitle, { color: primaryColor }]}>SCHOOL CONTACT</Text>
            <Text style={styles.contactValue}>TEL: {schoolHotline}</Text>
            <Text style={styles.contactValue} numberOfLines={1}>{schoolEmail}</Text>
            <Text style={styles.contactValue} numberOfLines={1}>{schoolAddress}</Text>
          </View>
        </View>

        <View style={styles.notice}>
          <SVGIcon name="information-circle-outline" size={15} color={primaryColor} />
          <Text style={styles.noticeText}>
            If found, please return this card to the school administration or contact the school using the details above.
          </Text>
        </View>

        <View style={styles.backFooter}>
          <View style={styles.signatureBox}>
            {signatureSource ? (
              <Image source={signatureSource} style={styles.signatureImage} resizeMode="contain" />
            ) : (
              <View style={styles.signatureLine} />
            )}
            <Text style={styles.signatureLabel}>AUTHORIZED SIGNATURE</Text>
          </View>
          <View style={{ alignItems: "center" }}>
            <View style={[styles.holoBadge, { borderColor: primaryColor }]}>
              <Text style={[styles.holoText, { color: primaryColor }]}>✓ AUTHENTIC</Text>
            </View>
            <Text style={styles.scanText}>SCAN TO VERIFY</Text>
          </View>
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.tabContainer}>
        {(["FRONT", "BACK"] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            activeOpacity={0.8}
            style={[styles.tabButton, activeTab === tab && { backgroundColor: primaryColor }]}
            onPress={() => setActiveTab(tab)}
          >
            <SVGIcon name="card-outline" size={16} color={activeTab === tab ? "#FFFFFF" : "#64748B"} />
            <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.cardContainer}>
        {activeTab === "FRONT" ? renderFrontCard() : renderBackCard()}
      </View>

      <View style={styles.exportContainer}>
        <TouchableOpacity
          activeOpacity={0.85}
          style={[styles.exportButton, { backgroundColor: primaryColor }]}
          onPress={handleExportPDFAction}
          disabled={isExporting}
        >
          {isExporting ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <>
              <SVGIcon name="document-text-outline" size={17} color="#FFFFFF" />
              <Text style={styles.exportText}>EXPORT PDF</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={[styles.exportButton, styles.imageExportButton, { borderColor: primaryColor }]}
          onPress={handleExportImageAction}
          disabled={isExporting}
        >
          {isExporting ? (
            <ActivityIndicator color={primaryColor} size="small" />
          ) : (
            <>
              <SVGIcon name="image-outline" size={17} color={primaryColor} />
              <Text style={[styles.exportText, { color: primaryColor }]}>SAVE IMAGE</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { width: "100%", alignItems: "center", paddingVertical: 12 },
  tabContainer: {
    flexDirection: "row",
    backgroundColor: "#EEF2F7",
    padding: 4,
    borderRadius: 14,
    marginBottom: 22,
    width: 250,
  },
  tabButton: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  tabText: { fontSize: 11, fontWeight: "800", color: "#64748B", letterSpacing: 0.8 },
  activeTabText: { color: "#FFFFFF" },

  cardContainer: { width: 350, height: 226, marginBottom: 20, alignItems: "center" },
  idCard: {
    width: 350,
    height: 226,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    position: "relative",
    ...SHADOWS.medium,
  },

  // WAVE HEADER - Uses only school colors
  waveHeader: {
    height: 66,
    paddingHorizontal: 13,
    paddingTop: 8,
    position: "relative",
    overflow: "hidden",
  },
  waveHeaderSmall: {
    height: 58,
    paddingHorizontal: 13,
    paddingTop: 8,
    position: "relative",
    overflow: "hidden",
  },
  waveCurve: {
    position: "absolute",
    bottom: -18,
    left: -20,
    right: -20,
    height: 28,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 120,
    borderTopRightRadius: 120,
  },
  topBar: { flexDirection: "row", alignItems: "center", gap: 10, zIndex: 2 },
  headerText: { flex: 1 },

  logoContainer: {
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          alignItems: "center",
    borderWidth: 2,
    overflow: "hidden",
    flexShrink: 0,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  logoFallback: { fontSize: 20, fontWeight: "900" },

  // FRONT
  schoolName: { fontSize: 14, fontWeight: "900", color: "#FFFFFF", letterSpacing: 0.6, lineHeight: 17 },
  schoolSub: { fontSize: 6.8, fontWeight: "800", color: "#FFFFFF", opacity: 0.95, letterSpacing: 1.4, marginTop: 2 },

  frontBody: { flex: 1, flexDirection: "row", paddingHorizontal: 13, gap: 13, alignItems: "center", paddingTop: 2 },
  photoWrap: { alignItems: "center", width: 88 },
  photoFrame: {
    width: 84,
    height: 98,
    borderRadius: 14,
    borderWidth: 3,
    padding: 2.5,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  studentPhoto: { width: "100%", height: "100%", borderRadius: 10 },
  studentPill: { marginTop: -9, paddingHorizontal: 11, paddingVertical: 3.5, borderRadius: 20, elevation: 2 },
  studentPillText: { color: "#FFF", fontSize: 6.5, fontWeight: "900", letterSpacing: 1.4 },
  mottoUnderPhoto: { marginTop: 5, fontSize: 8, fontWeight: "800", fontStyle: "italic", textAlign: "center" },

  details: { flex: 1, justifyContent: "center" },
  label: { fontSize: 6.5, color: "#94A3B8", fontWeight: "900", letterSpacing: 1.2 },
  studentName: { fontSize: 14, color: "#1E1B4B", fontWeight: "900", lineHeight: 16.5, marginTop: 2, marginBottom: 6 },
  detailRow: { flexDirection: "row", gap: 8, marginBottom: 6 },
  detailBox: { flex: 1 },
  detailValue: { fontSize: 11, fontWeight: "900", color: "#1E293B", marginTop: 2 },
  chipRow: { flexDirection: "row", gap: 7, flexWrap: "wrap" },
  chip: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20 },
  chipTextDark: { fontSize: 7.5, fontWeight: "900" },
  chipVerified: { backgroundColor: "#ECFDF5", borderWidth: 1, borderColor: "#A7F3D0", paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20 },
  chipVerifiedText: { fontSize: 7.5, fontWeight: "900", color: "#047857" },

  frontFooter: {
    height: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderTopWidth: 1.5,
  },
  mottoLabel: { fontSize: 6.5, fontWeight: "900", letterSpacing: 1.5 },
  motto: { fontSize: 9.5, fontWeight: "800", color: "#FFFFFF", fontStyle: "italic", marginTop: 2 },
  footerSub: { fontSize: 6.5, color: "#FFFFFF", opacity: 0.8, fontWeight: "600", marginTop: 2 },
  qrWrap: { alignItems: "center", gap: 2 },
  scanTextWhite: { fontSize: 6, fontWeight: "900", letterSpacing: 0.8 },

  qrContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    padding: 3,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  qrImage: { width: "100%", height: "100%" },

  // BACK
  backTop: { flexDirection: "row", alignItems: "center", gap: 9, zIndex: 2 },
  backSchoolName: { fontSize: 11.5, fontWeight: "900", color: "#FFFFFF", letterSpacing: 0.4 },
  backSub: { fontSize: 7, fontWeight: "800", color: "#FFFFFF", opacity: 0.85, letterSpacing: 1, marginTop: 2 },
  backBody: { flex: 1, paddingHorizontal: 13, paddingTop: 9, paddingBottom: 9, justifyContent: "space-between" },
  backNameRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  backName: { fontSize: 11, fontWeight: "900", color: "#1E1B4B", marginTop: 2 },
  backId: { fontSize: 8.5, fontWeight: "900", marginTop: 2 },
  yearBadge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20 },
  yearBadgeText: { color: "#FFF", fontSize: 7.5, fontWeight: "900" },

  infoGrid: { flexDirection: "row", gap: 8, marginTop: 7 },
  infoCard: { flex: 1, backgroundColor: "#F8FAFC", borderWidth: 1, borderRadius: 10, padding: 7 },
  sectionTitle: { fontSize: 6.5, fontWeight: "900", letterSpacing: 0.7, marginBottom: 4 },
  contactName: { fontSize: 8.5, fontWeight: "800", color: "#1E293B" },
  contactValue: { fontSize: 7.5, fontWeight: "600", color: "#475569", lineHeight: 11 },

  notice: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: 8,
    padding: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 7,
  },
  noticeText: { flex: 1, fontSize: 6.8, lineHeight: 9.5, color: "#475569", fontWeight: "600" },

  backFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginTop: 6 },
  signatureBox: { alignItems: "center", minWidth: 100 },
  signatureImage: { width: 84, height: 20 },
  signatureLine: { width: 90, height: 18, borderBottomWidth: 1, borderBottomColor: "#64748B" },
  signatureLabel: { fontSize: 6, color: "#64748B", fontWeight: "900", letterSpacing: 0.6, marginTop: 2 },
  holoBadge: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: "#ECFDF5" },
  holoText: { fontSize: 6.5, fontWeight: "900", letterSpacing: 0.5 },
  scanText: { fontSize: 5.5, color: "#64748B", fontWeight: "900", letterSpacing: 0.5, marginTop: 3 },

  // EXPORT
  exportContainer: { flexDirection: "row", gap: 10, marginTop: 8 },
  exportButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 11,
    gap: 7,
    minWidth: 130,
  },
  imageExportButton: { backgroundColor: "#FFFFFF", borderWidth: 1.2 },
  exportText: { fontSize: 10, fontWeight: "900", color: "#FFFFFF", letterSpacing: 0.6 },
});