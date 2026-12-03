import { Image as RNImage, Platform } from "react-native";
import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { PDFDocument } from "pdf-lib";
import { SCHOOL_CONFIG } from "../../constants/Config";
import { getSchoolLogo } from "../../constants/Logos";
import { getSchoolSignature } from "../../constants/Signatures";
import { generateQRCodeDataUri } from "../qrCodeGenerator";

export interface StudentIDCardData {
  id: string;
  studentIdNumber?: string;
  fullName: string;
  className?: string;
  academicYear?: string;
  photoURL?: string;
  parentName?: string;
  parentPhone?: string;
  dateOfBirth?: string;
  bloodGroup?: string;
}

export interface StudentIDCardOptions {
  schoolName?: string;
  schoolLogo?: any;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  accentLight?: string;
  schoolHotline?: string;
  schoolEmail?: string;
  schoolAddress?: string;
  schoolMotto?: string;
  signatureUrl?: any;
  schoolId?: string;
  academicYear?: string;
}

export function getNumericStudentId(student: {
  id: string;
  studentIdNumber?: string;
  indexNumber?: string;
  admissionNo?: string;
  className?: string;
}, schoolName?: string, studentIndex?: number): string {
  const existing = student.studentIdNumber || student.indexNumber || student.admissionNo;
  if (existing && existing.length >= 3 && /[A-Za-z]/.test(existing)) {
    return existing.toUpperCase();
  }
  if (student.className && student.className !== "Unassigned") {
    const cleaned = student.className.trim();
    let classCode = "ST";
    const match = cleaned.match(/([A-Za-z]+)\s*(\d+)/);
    if (match) {
      classCode = (match[1].charAt(0) + match[2]).toUpperCase();
    } else {
      const words = cleaned.split(/\s+/);
      classCode = words.map(w => w.charAt(0)).join("").toUpperCase();
      if (classCode.length > 4) classCode = classCode.substring(0, 4);
    }
    let serial = studentIndex;
    if (!serial || serial < 1) {
      let hash = 0;
      const str = student.id || "student";
      for (let i = 0; i < str.length; i++) {
        hash = (hash << 5) - hash + str.charCodeAt(i);
        hash |= 0;
      }
      serial = (Math.abs(hash) % 8) + 1;
    }
    const serialPadded = serial < 10 ? "0" + serial : serial.toString();
    return `${classCode}${serialPadded}`;
  }
  let schoolCode = "EDU";
  const nameToUse = schoolName || "EduEaz Academy";
  const words = nameToUse.trim().split(/\s+/);
  if (words.length >= 2) {
    schoolCode = words.map(w => w.charAt(0)).join("").toUpperCase();
    if (schoolCode.length > 4 || schoolCode.length < 2) {
      schoolCode = nameToUse.replace(/[^A-Za-z]/g, "").substring(0, 3).toUpperCase();
    }
  } else {
    schoolCode = nameToUse.replace(/[^A-Za-z]/g, "").substring(0, 3).toUpperCase();
  }
  let serial = studentIndex;
  if (!serial || serial < 1) {
    let hash = 0;
    const str = student.id || "student";
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    serial = (Math.abs(hash) % 99) + 1;
  }
  const serialPadded = serial < 10 ? "00" + serial : serial < 100 ? "0" + serial : serial.toString();
  return `${schoolCode}${serialPadded}`;
}

const SCHOOL_WEB_URLS: Record<string, string> = {
  afahjoy: "https://edueaz-c7db2.web.app/schools/gilead",
  beano: "https://edueaz-c7db2.web.app/schools/beano-educational",
  morgis: "https://edueaz-c7db2.web.app/schools/kings-kids",
  IBS: "https://edueaz-c7db2.web.app/schools/advent-reformed",
  eagles: "https://edueaz-c7db2.web.app/schools/edueaz-schools",
  perfect: "https://edueaz-c7db2.web.app/schools/angels-pride",
  creation: "https://edueaz-c7db2.web.app/schools/creation-star",
  jewel: "https://edueaz-c7db2.web.app/schools/jewel-star",
  clis: "https://edueaz-c7db2.web.app/schools/asaph-christian",
  model: "https://edueaz-c7db2.web.app/schools/kingsdee-memorial",
  lilies: "https://edueaz-c7db2.web.app/schools/royal-lillies",
  stone: "https://edueaz-c7db2.web.app/schools/josepac",
  brain: "https://edueaz-c7db2.web.app/schools/bright-brains",
  cascom: "https://edueaz-c7db2.web.app/schools/christ-apostolic-complex",
  abijah: "https://edueaz-c7db2.web.app/schools/abijah-adesua",
  bms: "https://edueaz-c7db2.web.app/schools/bethesda-methodist",
  kent: "https://edueaz-c7db2.web.app/schools/yamin-international",
  bishops: "https://edueaz-c7db2.web.app/schools/mighty-institute",
};

export function getSchoolWebUrl(schoolId?: string): string {
  const id = (schoolId || SCHOOL_CONFIG.schoolId || "eagles").trim();
  return SCHOOL_WEB_URLS[id] || (SCHOOL_CONFIG as any).webUrl || "https://edueaz-c7db2.web.app/schools/edueaz-schools";
}

export function generateStudentQRData(
  student: StudentIDCardData,
  schoolName: string,
  schoolHotline: string,
  numericId: string,
  academicYear: string,
  schoolId?: string
): string {
  return getSchoolWebUrl(schoolId);
}

export function getInitialsAvatar(fullName: string, primaryColor: string = "#4C1D95"): string {
  const initials = (fullName || "Student")
    .split(" ")
    .map((n) => n.charAt(0))
    .join("")
    .substring(0, 2)
    .toUpperCase();
  const hex = primaryColor.startsWith("#") ? primaryColor.substring(1) : "4C1D95";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" fill="%23${hex}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="%23ffffff" font-size="80" font-family="sans-serif" font-weight="bold">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${svg}`;
}

export async function resolveAssetToBase64(source: any, fallbackName: string = "Student", primaryColor: string = "#4C1D95"): Promise<string> {
  if (!source || (typeof source === "string" && (source.includes("ui-avatars.com") || source.trim() === ""))) {
    return getInitialsAvatar(fallbackName, primaryColor);
  }
  if (typeof source === "string" && source.startsWith("data:")) return source;
  try {
    let uri = "";
    if (typeof source === "number") {
      const resolved = RNImage.resolveAssetSource(source);
      if (resolved?.uri) uri = resolved.uri;
      else {
        const asset = Asset.fromModule(source);
        await asset.downloadAsync();
        uri = asset.localUri || asset.uri;
      }
    } else if (typeof source === "string") uri = source;
    else if (typeof source === "object" && source !== null) {
      if (typeof source.default === "string") uri = source.default;
      else if (typeof source.default === "object" && source.default?.uri) uri = source.default.uri;
      else if (typeof source.uri === "string") uri = source.uri;
      else {
        const resolved = RNImage.resolveAssetSource(source);
        if (resolved?.uri) uri = resolved.uri;
      }
    }
    if (!uri || uri.includes("ui-avatars.com")) return getInitialsAvatar(fallbackName, primaryColor);
    if (uri.startsWith("data:")) return uri;
    if (Platform.OS === "web") {
      try {
        const response = await fetch(uri, { mode: "cors" });
        if (!response.ok) throw new Error("Network response not ok");
        const blob = await response.blob();
        return await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const res = reader.result as string;
            if (res?.startsWith("data:")) resolve(res);
            else resolve(getInitialsAvatar(fallbackName, primaryColor));
          };
          reader.onerror = () => resolve(getInitialsAvatar(fallbackName, primaryColor));
          reader.readAsDataURL(blob);
        });
      } catch {
        return getInitialsAvatar(fallbackName, primaryColor);
      }
    } else {
      if (uri.startsWith("http://") || uri.startsWith("https://")) {
        const filename = uri.split("/").pop()?.split("?")[0] || "temp.png";
        const fileUri = `${FileSystem.cacheDirectory}${Date.now()}_${filename}`;
        const downloadRes = await FileSystem.downloadAsync(uri, fileUri);
        const base64 = await FileSystem.readAsStringAsync(downloadRes.uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        const ext = filename.toLowerCase().endsWith(".jpg") || filename.toLowerCase().endsWith(".jpeg") ? "jpeg" : "png";
        return `data:image/${ext};base64,${base64}`;
      }
      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      return `data:image/png;base64,${base64}`;
    }
  } catch (err) {
    return getInitialsAvatar(fallbackName, primaryColor);
  }
}

// Shared layout constants — single source of truth for PNG + PDF
const CARD_W = 620;
const CARD_H = 390;
const GAP_X = 45;
const PADDING = 30;
const ROW_H = CARD_H + 40;
const PER_PAGE = 2; // 2 students per PDF page, same as generateHTML

export class StudentIDCardPDFGenerator {
  private options: StudentIDCardOptions;
  private schoolId: string;

  constructor(options?: StudentIDCardOptions) {
    this.schoolId = options?.schoolId || SCHOOL_CONFIG.schoolId || "eagles";
    const logoAsset = options?.schoolLogo || getSchoolLogo(this.schoolId);
    const signatureAsset = options?.signatureUrl || getSchoolSignature(this.schoolId);
    const primary = options?.primaryColor || SCHOOL_CONFIG.primaryColor || SCHOOL_CONFIG.brandPrimary || "#4C1D95";
    const rawSecondary = options?.secondaryColor || SCHOOL_CONFIG.secondaryColor;
    const secondary = rawSecondary && rawSecondary !== primary ? rawSecondary : primary;
    this.options = {
      schoolName: options?.schoolName || SCHOOL_CONFIG.fullName || SCHOOL_CONFIG.name || "EduEaz Academy",
      schoolLogo: logoAsset,
      primaryColor: primary,
      secondaryColor: secondary,
      accentColor: options?.accentColor || (SCHOOL_CONFIG as any).accentColor || (SCHOOL_CONFIG as any).gold || "#F59E0B",
      accentLight: options?.accentLight || (SCHOOL_CONFIG as any).accentLight || "#FEF3C7",
      schoolHotline: options?.schoolHotline || SCHOOL_CONFIG.hotline || "+233 20 000 0000",
      schoolEmail: options?.schoolEmail || SCHOOL_CONFIG.email || "info@edueaz.com",
      schoolAddress: options?.schoolAddress || SCHOOL_CONFIG.address || "Accra, Ghana",
      schoolMotto: options?.schoolMotto || SCHOOL_CONFIG.motto || "Dwen Hwe Kan",
      signatureUrl: signatureAsset,
      academicYear: options?.academicYear || "2026/2027",
    };
  }

  // ---------- HTML fallback (native only) — kept for Print, same layout for PDF & Image ----------
  private async generateSingleCardHTML(student: StudentIDCardData): Promise<string> {
    const primary = this.options.primaryColor || "#4C1D95";
    const secondary = this.options.secondaryColor || primary;
    const accent = this.options.accentColor || "#F59E0B";
    const accentLight = this.options.accentLight || "#FEF3C7";
    const schoolName = this.options.schoolName || "School Name";
    const schoolHotline = this.options.schoolHotline || "";
    const schoolEmail = this.options.schoolEmail || "";
    const schoolAddress = this.options.schoolAddress || "";
    const schoolMotto = this.options.schoolMotto || "Dwen Hwe Kan";
    const numericStudentId = getNumericStudentId(student, schoolName);
    const academicYear = student.academicYear || this.options.academicYear || "2026/2027";
    const className = student.className || "Unassigned";
    const schoolLogoBase64 = await resolveAssetToBase64(this.options.schoolLogo, schoolName, primary);
    const signatureBase64 = await resolveAssetToBase64(this.options.signatureUrl, "Signature", primary);
    const photoBase64 = await resolveAssetToBase64(student.photoURL, student.fullName, primary);
    const finalPhotoBase64 = photoBase64 || getInitialsAvatar(student.fullName, primary);
    const qrVitalText = generateStudentQRData(student, schoolName, schoolHotline, numericStudentId, academicYear, this.schoolId);
    const qrBase64 = generateQRCodeDataUri(qrVitalText);
    return `
      <div class="card-pair">
        <div class="id-card">
          <div class="wave-header" style="background:linear-gradient(135deg, ${primary}, ${secondary})">
            <div class="top-bar">
              <div class="logo-badge" style="border-color:${accent}">${schoolLogoBase64 ? `<img src="${schoolLogoBase64}" />` : `<span style="color:${primary}">${schoolName.charAt(0)}</span>`}</div>
              <div class="header-text">
                <div class="school-name">${schoolName.toUpperCase()}</div>
                <div class="school-sub">OFFICIAL STUDENT IDENTIFICATION CARD</div>
              </div>
            </div>
            <div class="wave-curve"></div>
          </div>
          <div class="front-body">
            <div class="photo-wrap">
              <div class="photo-frame" style="border-color:${accent}"><img src="${finalPhotoBase64}" /></div>
              <div class="student-pill" style="background:${primary}">STUDENT</div>
            </div>
            <div class="details">
              <div class="label">FULL NAME</div>
              <div class="student-name">${student.fullName.toUpperCase()}</div>
              <div class="detail-row">
                <div class="detail-box"><div class="label">STUDENT ID</div><div class="detail-value" style="color:${primary}">${numericStudentId}</div></div>
                <div class="detail-box"><div class="label">CLASS</div><div class="detail-value">${className}</div></div>
              </div>
              <div class="detail-row">
                <div class="detail-box"><div class="label">ACADEMIC YEAR</div><div class="detail-value" style="color:${primary}">${academicYear}</div></div>
              </div>
            </div>
          </div>
          <div class="front-footer" style="background:linear-gradient(90deg, ${primary}, ${secondary})">
            <div class="motto-wrap">
              <div class="motto-label">OUR MOTTO</div>
              <div class="motto">"${schoolMotto}"</div>
              <div class="footer-sub">${schoolName} • ${schoolHotline}</div>
            </div>
            <div class="qr-wrap">
              <div class="qr-box"><img src="${qrBase64}" /></div>
              <div class="scan-white">SCAN TO VERIFY</div>
            </div>
          </div>
        </div>
        <div class="id-card">
          <div class="wave-header-small" style="background:linear-gradient(135deg, ${primary}, ${secondary})">
            <div class="back-top">
              <div class="logo-badge small" style="border-color:${accent}">${schoolLogoBase64 ? `<img src="${schoolLogoBase64}" />` : `<span style="color:${primary}">${schoolName.charAt(0)}</span>`}</div>
              <div style="flex:1"><div class="back-school">${schoolName.toUpperCase()}</div><div class="back-sub">STUDENT IDENTIFICATION CARD</div></div>
              <div class="qr-box small"><img src="${qrBase64}" /></div>
            </div>
            <div class="wave-curve"></div>
          </div>
          <div class="back-body">
            <div class="back-name-row">
              <div style="flex:1"><div class="label">CARD HOLDER</div><div class="back-name">${student.fullName.toUpperCase()}</div><div class="back-id" style="color:${primary}">ID: ${numericStudentId} • ${className} • ${academicYear}</div></div>
              <div class="year-badge" style="background:${primary}">${academicYear}</div>
            </div>
            <div class="info-grid">
              <div class="info-card" style="border-color:${accentLight}"><div class="section-title" style="color:${primary}">EMERGENCY CONTACT</div><div class="contact-name">${student.parentName || "Parent / Guardian"}</div><div class="contact-value">${student.parentPhone || "Contact unavailable"}</div></div>
              <div class="info-card" style="border-color:${accentLight}"><div class="section-title" style="color:${primary}">SCHOOL CONTACT</div><div class="contact-value">TEL: ${schoolHotline}</div><div class="contact-value">${schoolEmail}</div><div class="contact-value">${schoolAddress}</div></div>
            </div>
            <div class="notice">ℹ If found, please return this card to the school administration or contact the school using the details above.</div>
            <div class="back-footer">
              <div class="sig-box">${signatureBase64 ? `<img src="${signatureBase64}" />` : `<div class="sig-line"></div>`}<div class="sig-label">AUTHORIZED SIGNATURE</div></div>
              <div style="text-align:center"><div class="auth-badge" style="border-color:${primary};color:${primary}">✓ AUTHENTIC</div><div class="scan-text">SCAN TO VERIFY</div></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  public async generateHTML(students: StudentIDCardData[] | StudentIDCardData): Promise<string> {
    const primary = this.options.primaryColor || "#4C1D95";
    const accent = this.options.accentColor || "#F59E0B";
    const studentList = Array.isArray(students) ? students : students ? [students] : [];
    const pageSize = PER_PAGE;
    const pages: StudentIDCardData[][] = [];
    for (let i = 0; i < studentList.length; i += pageSize) pages.push(studentList.slice(i, i + pageSize));
    const pagesHTML = await Promise.all(
      pages.map(async (pageStudents) => {
        const pairsHTML = await Promise.all(pageStudents.map((s) => this.generateSingleCardHTML(s)));
        return `<div class="card-page">${pairsHTML.join("\n")}</div>`;
      })
    );
    const cardsHTML = pagesHTML.join("\n");
    return `
      <!DOCTYPE html><html><head><meta charset="utf-8" /><title>Student ID Cards</title>
      <style>
        @page { size: A4 portrait; margin: 10mm; }
        * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; margin:0; padding:0; }
        body { background:#fff; color:#0f172a; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
        .card-page { display:flex; flex-direction:column; align-items:center; page-break-after:always; break-after:page; padding-top:5mm; min-height:270mm; }
        .card-page:last-child { page-break-after:avoid; break-after:avoid; }
        .card-pair { display:flex; flex-direction:row; justify-content:space-around; align-items:center; margin-bottom:22px; page-break-inside:avoid; break-inside:avoid; gap:12px; }
        .id-card { width:85.6mm; height:54mm; border-radius:12px; background:#fff; overflow:hidden; position:relative; border:1px solid #E5E7EB; display:flex; flex-direction:column; justify-content:space-between; box-shadow:0 2px 8px rgba(0,0,0,0.12); -webkit-print-color-adjust:exact; print-color-adjust:exact; }
        .wave-header { height:66px; padding:8px 13px 0; position:relative; overflow:hidden; border-top:2.5px solid ${accent}; }
        .wave-header-small { height:58px; padding:8px 13px 0; position:relative; overflow:hidden; }
        .wave-curve { position:absolute; bottom:-18px; left:-20px; right:-20px; height:28px; background:#fff; border-top-left-radius:120px; border-top-right-radius:120px; }
        .logo-badge { width:44px; height:44px; border-radius:50%; background:#fff; display:flex; align-items:center; justify-content:center; border:2px solid #F59E0B; overflow:hidden; flex-shrink:0; box-shadow:0 2px 6px rgba(0,0,0,0.15); }
        .logo-badge.small { width:38px; height:38px; }
        .logo-badge img { width:38px; height:38px; object-fit:contain; }
        .logo-badge.small img { width:32px; height:32px; }
        .logo-badge span { font-size:20px; font-weight:900; }
        .top-bar { display:flex; align-items:center; gap:10px; position:relative; z-index:2; }
        .header-text { flex:1; }
        .school-name { font-size:14.5px; font-weight:900; color:#fff; letter-spacing:.8px; text-shadow:0 1px 2px rgba(0,0,0,0.3); line-height:17.5px; }
        .school-sub { font-size:7.2px; font-weight:800; color:#fff; opacity:1; letter-spacing:1.5px; margin-top:2px; text-shadow:0 1px 1px rgba(0,0,0,0.2); }
        .front-body { flex:1; display:flex; flex-direction:row; padding:2px 13px 0; gap:13px; align-items:center; }
        .photo-wrap { display:flex; flex-direction:column; align-items:center; width:88px; }
        .photo-frame { width:84px; height:98px; border-radius:14px; border:3px solid ${accent}; padding:2.5px; background:#fff; overflow:hidden; box-shadow:0 3px 8px rgba(0,0,0,0.15); }
        .photo-frame img { width:100%; height:100%; object-fit:cover; border-radius:10px; }
        .student-pill { margin-top:-9px; padding:3.5px 11px; border-radius:20px; color:#fff; font-size:6.5px; font-weight:900; letter-spacing:1.4px; }
        .details { flex:1; }
        .label { font-size:6.5px; color:#64748B; font-weight:900; letter-spacing:1.2px; }
        .student-name { font-size:15px; color:${primary}; font-weight:900; line-height:17.5px; margin:2px 0 6px; max-height:35px; overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; }
        .detail-row { display:flex; gap:8px; margin-bottom:6px; }
        .detail-box { flex:1; }
        .detail-value { font-size:11.5px; font-weight:900; color:${primary}; margin-top:2px; }
        .front-footer { height:54px; display:flex; align-items:center; justify-content:space-between; padding:6px 12px; border-top:1.5px solid ${accent}; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
        .motto-wrap { flex:1; }
        .motto-label { font-size:6.5px; font-weight:900; color:${accent}; letter-spacing:1.5px; }
        .motto { font-size:9.5px; font-weight:800; color:#fff; font-style:italic; margin-top:2px; }
        .footer-sub { font-size:6.5px; color:#fff; opacity:.8; font-weight:600; margin-top:2px; }
        .qr-wrap { display:flex; flex-direction:column; align-items:center; gap:2px; }
        .qr-box { width:42px; height:42px; background:#fff; border-radius:8px; padding:3px; border:1px solid #E2E8F0; display:flex; align-items:center; justify-content:center; box-shadow:0 2px 4px rgba(0,0,0,0.12); }
        .qr-box.small { width:40px; height:40px; }
        .qr-box img { width:100%; height:100%; }
        .scan-white { font-size:6px; color:${accent}; font-weight:900; letter-spacing:.8px; }
        .back-top { display:flex; align-items:center; gap:9px; position:relative; z-index:2; }
        .back-school { font-size:11.5px; font-weight:900; color:#fff; }
        .back-sub { font-size:7px; font-weight:800; color:#fff; opacity:.85; letter-spacing:1px; margin-top:2px; }
        .back-body { flex:1; padding:9px 13px; display:flex; flex-direction:column; justify-content:space-between; }
        .back-name-row { display:flex; align-items:center; justify-content:space-between; gap:8px; }
        .back-name { font-size:11px; font-weight:900; color:#1E1B4B; margin-top:2px; }
        .back-id { font-size:8.5px; font-weight:900; margin-top:2px; }
        .year-badge { padding:5px 9px; border-radius:20px; color:#fff; font-size:7.5px; font-weight:900; white-space:nowrap; }
        .info-grid { display:flex; gap:8px; margin-top:7px; }
        .info-card { flex:1; background:#F8FAFC; border:1px solid #EDE9FE; border-radius:10px; padding:7px; }
        .section-title { font-size:6.5px; font-weight:900; letter-spacing:.7px; margin-bottom:4px; }
        .contact-name { font-size:8.5px; font-weight:800; color:#1E293B; }
        .contact-value { font-size:7.5px; font-weight:600; color:#475569; line-height:11px; }
        .notice { background:#FFFBEB; border:1px solid #FDE68A; border-radius:8px; padding:6px; font-size:6.8px; line-height:9.5px; color:#475569; font-weight:600; margin-top:7px; }
        .back-footer { display:flex; justify-content:space-between; align-items:flex-end; margin-top:6px; }
        .sig-box { text-align:center; min-width:100px; }
        .sig-box img { width:84px; height:20px; object-fit:contain; }
        .sig-line { width:90px; height:18px; border-bottom:1px solid #64748B; margin:0 auto; }
        .sig-label { font-size:6px; color:#64748B; font-weight:900; letter-spacing:.6px; margin-top:2px; }
        .auth-badge { border:1px solid #4C1D95; border-radius:20px; padding:3px 8px; font-size:6.5px; font-weight:900; display:inline-block; background:#ECFDF5; }
        .scan-text { font-size:5.5px; color:#64748B; font-weight:900; letter-spacing:.5px; margin-top:3px; }
      </style></head><body>${cardsHTML}</body></html>
    `;
  }

  private printWebHTML(htmlContent: string): void {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed"; iframe.style.right = "0"; iframe.style.bottom = "0";
    iframe.style.width = "0"; iframe.style.height = "0"; iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document || iframe.contentDocument;
    if (doc) {
      doc.open(); doc.write(htmlContent); doc.close();
      setTimeout(() => {
        try { iframe.contentWindow?.focus(); iframe.contentWindow?.print(); } catch (e) { console.warn("Iframe print error:", e); }
        setTimeout(() => { if (document.body.contains(iframe)) document.body.removeChild(iframe); }, 3000);
      }, 500);
    }
  }

  public async generateAndPrint(students: StudentIDCardData[]): Promise<void> {
    if (!students?.length) return;
    if (Platform.OS === "web") {
      // Print from the same canvas PNGs so print == PNG == PDF
      const pngs = await this.renderAllCardsToPngs(students);
      const html = this.buildImageOnlyHTML(pngs);
      this.printWebHTML(html);
    } else {
      const htmlContent = await this.generateHTML(students);
      await Print.printAsync({ html: htmlContent });
    }
  }

  private drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fillColor?: string | CanvasGradient, strokeColor?: string, strokeWidth = 1) {
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    if (fillColor) { ctx.fillStyle = fillColor; ctx.fill(); }
    if (strokeColor) { ctx.strokeStyle = strokeColor; ctx.lineWidth = strokeWidth; ctx.stroke(); }
  }
  private drawRoundedRectBottom(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fillColor: string | CanvasGradient) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r); ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r); ctx.closePath();
    ctx.fillStyle = fillColor; ctx.fill();
  }

  // ---------- SINGLE CANVAS RENDERER: used by PNG, PDF and Print ----------
  private async loadWebImage(dataUri: string): Promise<HTMLImageElement | null> {
    if (!dataUri) return null;
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img); img.onerror = () => resolve(null); img.src = dataUri;
    });
  }

  private async drawOneStudentRow(
    ctx: CanvasRenderingContext2D,
    student: StudentIDCardData,
    yOffset: number,
    shared: { primary: string; secondary: string; accent: string; accentLight: string; schoolName: string; schoolHotline: string; schoolEmail: string; schoolAddress: string; schoolMotto: string; logoImg: HTMLImageElement | null; sigImg: HTMLImageElement | null }
  ) {
    const { primary, secondary, accent, accentLight, schoolName, schoolHotline, schoolEmail, schoolAddress, schoolMotto, logoImg, sigImg } = shared;
    const numericId = getNumericStudentId(student, schoolName);
    const acadYear = student.academicYear || this.options.academicYear || "2026/2027";
    const clsName = student.className || "Unassigned";
    const photoBase64 = await resolveAssetToBase64(student.photoURL, student.fullName, primary);
    const photoImg = await this.loadWebImage(photoBase64);
    const qrText = generateStudentQRData(student, schoolName, schoolHotline, numericId, acadYear, this.schoolId);
    const qrImg = await this.loadWebImage(generateQRCodeDataUri(qrText));
    const cardWidth = CARD_W; const cardHeight = CARD_H;

    // FRONT
    const xFront = PADDING; const yFront = yOffset;
    ctx.save();
    this.drawRoundedRect(ctx, xFront, yFront, cardWidth, cardHeight, 20, "#ffffff", "#E5E7EB", 2);
    ctx.fillStyle = accent; ctx.fillRect(xFront, yFront, cardWidth, 3);
    const headerH = 108;
    const gradHead = ctx.createLinearGradient(xFront, yFront + 3, xFront + cardWidth, yFront + headerH);
    gradHead.addColorStop(0, primary); gradHead.addColorStop(1, secondary);
    ctx.save();
    ctx.beginPath(); (ctx as any).roundRect(xFront, yFront + 3, cardWidth, headerH + 20, [0, 0, 0, 0]); ctx.clip();
    ctx.fillStyle = gradHead; ctx.fillRect(xFront, yFront + 3, cardWidth, headerH + 20);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(xFront + cardWidth / 2, yFront + headerH + 28, cardWidth * 0.62, 32, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const logoX = xFront + 26; const logoY = yFront + 18;
    ctx.beginPath(); ctx.arc(logoX + 38, logoY + 38, 38, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = accent; ctx.stroke();
    if (logoImg) ctx.drawImage(logoImg, logoX + 8, logoY + 8, 60, 60);
    else { ctx.fillStyle = primary; ctx.font = "bold 34px sans-serif"; ctx.textAlign = "center"; ctx.fillText(schoolName.charAt(0), logoX + 38, logoY + 50); }
    ctx.textAlign = "left"; ctx.fillStyle = "#fff"; ctx.font = "bold 23px sans-serif";
    ctx.fillText(schoolName.toUpperCase(), logoX + 92, logoY + 34, 340);
    ctx.fillStyle = "#fff"; ctx.globalAlpha = 1; ctx.font = "bold 11px sans-serif";
    ctx.fillText("OFFICIAL STUDENT IDENTIFICATION CARD", logoX + 92, logoY + 56);
    const photoX = xFront + 26; const photoY = yFront + 128; const photoW = 142; const photoH = 166;
    ctx.save(); this.drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 16, "#FFFFFF", accent, 4);
    ctx.save(); ctx.beginPath(); (ctx as any).roundRect(photoX + 3, photoY + 3, photoW - 6, photoH - 6, 12); ctx.clip();
    if (photoImg) ctx.drawImage(photoImg, photoX + 3, photoY + 3, photoW - 6, photoH - 6);
    ctx.restore(); ctx.restore();
    ctx.fillStyle = primary; ctx.beginPath(); (ctx as any).roundRect(photoX + 28, photoY + photoH - 12, 86, 24, 12); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center"; ctx.fillText("STUDENT", photoX + 71, photoY + photoH + 4);
    const infoX = xFront + 190; ctx.textAlign = "left";
    ctx.fillStyle = "#64748B"; ctx.font = "bold 11px sans-serif"; ctx.fillText("FULL NAME", infoX, yFront + 138);
    const fullNameStr = student.fullName.toUpperCase();
    ctx.fillStyle = primary;
    ctx.font = fullNameStr.length > 20 ? "bold 20px sans-serif" : "bold 24px sans-serif";
    const words = fullNameStr.split(" ");
    let line1 = ""; let line2 = "";
    for (let word of words) {
      const testLine = line1 ? line1 + " " + word : word;
      if (ctx.measureText(testLine).width < 380) line1 = testLine;
      else line2 = line2 ? line2 + " " + word : word;
    }
    ctx.fillText(line1, infoX, yFront + 162);
    if (line2) ctx.fillText(line2, infoX, yFront + 182, 380);
    ctx.strokeStyle = "#E2E8F0"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(infoX, yFront + 192); ctx.lineTo(xFront + cardWidth - 24, yFront + 192); ctx.stroke();
    ctx.fillStyle = "#64748B"; ctx.font = "bold 10px sans-serif"; ctx.fillText("STUDENT ID", infoX, yFront + 212); ctx.fillText("CLASS", infoX + 200, yFront + 212);
    ctx.fillStyle = primary; ctx.font = "bold 16px sans-serif"; ctx.fillText(numericId, infoX, yFront + 232);
    ctx.fillText(clsName, infoX + 200, yFront + 232, 180);
    ctx.fillStyle = "#64748B"; ctx.font = "bold 10px sans-serif"; ctx.fillText("ACADEMIC YEAR", infoX, yFront + 248);
    ctx.fillStyle = primary; ctx.font = "bold 16px sans-serif"; ctx.fillText(acadYear, infoX, yFront + 268, 180);
    const grad = ctx.createLinearGradient(xFront, yFront + 316, xFront + cardWidth, yFront + 316);
    grad.addColorStop(0, primary); grad.addColorStop(1, secondary);
    this.drawRoundedRectBottom(ctx, xFront, yFront + 316, cardWidth, 74, 20, grad);
    ctx.fillStyle = accent; ctx.fillRect(xFront, yFront + 316, cardWidth, 1.5);
    ctx.fillStyle = accent; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center"; ctx.fillText("OUR MOTTO", xFront + cardWidth / 2 - 30, yFront + 340);
    ctx.fillStyle = "#fff"; ctx.font = "italic bold 14px sans-serif"; ctx.fillText(`"${schoolMotto}"`, xFront + cardWidth / 2 - 30, yFront + 364, 420);
    ctx.fillStyle = "#fff"; ctx.globalAlpha = 0.8; ctx.font = "11px sans-serif"; ctx.fillText(`${schoolName} • ${schoolHotline}`, xFront + cardWidth / 2 - 30, yFront + 380, 420); ctx.globalAlpha = 1;
    if (qrImg) { ctx.fillStyle = "#fff"; ctx.beginPath(); (ctx as any).roundRect(xFront + cardWidth - 78, yFront + 326, 56, 56, 8); ctx.fill(); ctx.drawImage(qrImg, xFront + cardWidth - 76, yFront + 328, 52, 52); ctx.fillStyle = accent; ctx.font = "bold 10px sans-serif"; ctx.fillText("SCAN TO VERIFY", xFront + cardWidth - 50, yFront + 388); }
    ctx.restore();

    // BACK
    const xBack = PADDING + cardWidth + GAP_X; const yBack = yOffset;
    ctx.save();
    this.drawRoundedRect(ctx, xBack, yBack, cardWidth, cardHeight, 20, "#ffffff", "#E5E7EB", 2);
    const gradBack = ctx.createLinearGradient(xBack, yBack, xBack + cardWidth, yBack + 100);
    gradBack.addColorStop(0, primary); gradBack.addColorStop(1, secondary);
    ctx.save(); ctx.beginPath(); (ctx as any).roundRect(xBack, yBack, cardWidth, 100, [20, 20, 0, 0]); ctx.clip();
    ctx.fillStyle = gradBack; ctx.fillRect(xBack, yBack, cardWidth, 100);
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(xBack + cardWidth / 2, yBack + 108, cardWidth * 0.62, 28, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    const bLogoX = xBack + 24; const bLogoY = yBack + 16;
    ctx.beginPath(); ctx.arc(bLogoX + 30, bLogoY + 30, 30, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = accent; ctx.stroke();
    if (logoImg) ctx.drawImage(logoImg, bLogoX + 6, bLogoY + 6, 48, 48);
    ctx.textAlign = "left"; ctx.fillStyle = "#fff"; ctx.font = "bold 18px sans-serif"; ctx.fillText(schoolName.toUpperCase(), bLogoX + 76, bLogoY + 30, 360);
    ctx.fillStyle = "#fff"; ctx.globalAlpha = 0.85; ctx.font = "bold 11px sans-serif"; ctx.fillText("STUDENT IDENTIFICATION CARD", bLogoX + 76, bLogoY + 50); ctx.globalAlpha = 1;
    if (qrImg) { ctx.fillStyle = "#fff"; ctx.beginPath(); (ctx as any).roundRect(xBack + cardWidth - 72, bLogoY - 2, 52, 52, 8); ctx.fill(); ctx.drawImage(qrImg, xBack + cardWidth - 70, bLogoY, 48, 48); }
    const backY = yBack + 110; ctx.textAlign = "left";
    ctx.fillStyle = "#94A3B8"; ctx.font = "bold 11px sans-serif"; ctx.fillText("CARD HOLDER", xBack + 24, backY);
    ctx.fillStyle = "#1E1B4B"; ctx.font = "bold 19px sans-serif"; ctx.fillText(student.fullName.toUpperCase(), xBack + 24, backY + 24, 480);
    ctx.fillStyle = primary; ctx.font = "bold 14px sans-serif"; ctx.fillText(`ID: ${numericId} • ${clsName} • ${acadYear}`, xBack + 24, backY + 44);
    ctx.fillStyle = primary; ctx.beginPath(); (ctx as any).roundRect(xBack + cardWidth - 132, backY - 6, 108, 28, 14); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center"; ctx.fillText(acadYear, xBack + cardWidth - 78, backY + 13);
    const cardY = backY + 58;
    ctx.fillStyle = "#F8FAFC"; ctx.beginPath(); (ctx as any).roundRect(xBack + 24, cardY, 270, 70, 10); ctx.fill();
    ctx.strokeStyle = accentLight; ctx.lineWidth = 1; ctx.stroke();
    ctx.textAlign = "left"; ctx.fillStyle = primary; ctx.font = "bold 11px sans-serif"; ctx.fillText("EMERGENCY CONTACT", xBack + 36, cardY + 20);
    ctx.fillStyle = "#1E293B"; ctx.font = "bold 13px sans-serif"; ctx.fillText(student.parentName || "Parent / Guardian", xBack + 36, cardY + 40);
    ctx.fillStyle = "#475569"; ctx.font = "12px sans-serif"; ctx.fillText(student.parentPhone || "Contact unavailable", xBack + 36, cardY + 58);
    ctx.fillStyle = "#F8FAFC"; ctx.beginPath(); (ctx as any).roundRect(xBack + 306, cardY, 270, 70, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = primary; ctx.font = "bold 11px sans-serif"; ctx.fillText("SCHOOL CONTACT", xBack + 318, cardY + 18);
    ctx.fillStyle = "#475569"; ctx.font = "11px sans-serif"; ctx.fillText(`TEL: ${schoolHotline}`, xBack + 318, cardY + 34); ctx.fillText(schoolEmail, xBack + 318, cardY + 49, 240); ctx.fillText(schoolAddress, xBack + 318, cardY + 64, 240);
    const noticeY = cardY + 80;
    ctx.fillStyle = "#FFFBEB"; ctx.beginPath(); (ctx as any).roundRect(xBack + 24, noticeY, cardWidth - 48, 32, 8); ctx.fill();
    ctx.fillStyle = "#475569"; ctx.font = "11px sans-serif"; ctx.fillText("If found, please return this card to the school administration.", xBack + 36, noticeY + 20, cardWidth - 70);
    const footY = yBack + cardHeight - 48;
    if (sigImg) ctx.drawImage(sigImg, xBack + 24, footY - 14, 120, 32);
    else { ctx.strokeStyle = "#64748B"; ctx.beginPath(); ctx.moveTo(xBack + 24, footY + 16); ctx.lineTo(xBack + 144, footY + 16); ctx.stroke(); }
    ctx.fillStyle = "#64748B"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center"; ctx.fillText("AUTHORIZED SIGNATURE", xBack + 84, footY + 32);
    ctx.strokeStyle = primary; ctx.lineWidth = 1; ctx.beginPath(); (ctx as any).roundRect(xBack + cardWidth - 150, footY - 6, 126, 26, 13); ctx.stroke();
    ctx.fillStyle = primary; ctx.font = "bold 11px sans-serif"; ctx.fillText("✓ AUTHENTIC", xBack + cardWidth - 87, footY + 12);
    ctx.restore();
  }

  private async renderPageCanvas(pageStudents: StudentIDCardData[], shared: { primary: string; secondary: string; accent: string; accentLight: string; schoolName: string; schoolHotline: string; schoolEmail: string; schoolAddress: string; schoolMotto: string; logoImg: HTMLImageElement | null; sigImg: HTMLImageElement | null }): Promise<HTMLCanvasElement> {
    const totalWidth = PADDING * 2 + CARD_W * 2 + GAP_X;
    const totalHeight = PADDING * 2 + pageStudents.length * ROW_H;
    const canvas = document.createElement("canvas");
    canvas.width = totalWidth; canvas.height = totalHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, totalWidth, totalHeight);
    for (let i = 0; i < pageStudents.length; i++) {
      await this.drawOneStudentRow(ctx, pageStudents[i], PADDING + i * ROW_H, shared);
    }
    return canvas;
  }

  private async getSharedAssets() {
    const primary = this.options.primaryColor || "#4C1D95";
    const secondary = this.options.secondaryColor || primary;
    const accent = this.options.accentColor || "#F59E0B";
    const accentLight = this.options.accentLight || "#FEF3C7";
    const schoolName = this.options.schoolName || "EduEaz Academy";
    const schoolHotline = this.options.schoolHotline || "";
    const schoolEmail = this.options.schoolEmail || "";
    const schoolAddress = this.options.schoolAddress || "";
    const schoolMotto = this.options.schoolMotto || "Dwen Hwe Kan";
    const logoBase64 = await resolveAssetToBase64(this.options.schoolLogo, schoolName, primary);
    const sigBase64 = await resolveAssetToBase64(this.options.signatureUrl, "Signature", primary);
    const logoImg = await this.loadWebImage(logoBase64);
    const sigImg = await this.loadWebImage(sigBase64);
    return { primary, secondary, accent, accentLight, schoolName, schoolHotline, schoolEmail, schoolAddress, schoolMotto, logoImg, sigImg };
  }

  // One PNG per PDF page (PER_PAGE students), same bytes used for PNG export + PDF
  private async renderAllCardsToPngs(students: StudentIDCardData[]): Promise<string[]> {
    if (typeof document === "undefined") return [];
    const shared = await this.getSharedAssets();
    const pngs: string[] = [];
    for (let i = 0; i < students.length; i += PER_PAGE) {
      const page = students.slice(i, i + PER_PAGE);
      const canvas = await this.renderPageCanvas(page, shared);
      pngs.push(canvas.toDataURL("image/png"));
    }
    return pngs;
  }

  private buildImageOnlyHTML(pngs: string[]): string {
    const totalWidth = PADDING * 2 + CARD_W * 2 + GAP_X;
    const pages = pngs.map((png, idx) => {
      const isLast = idx === pngs.length - 1;
      return `<div class="pdf-page" style="page-break-after:${isLast ? "avoid" : "always"};break-after:${isLast ? "avoid" : "page"}"><img src="${png}" style="width:100%;height:auto;display:block;" /></div>`;
    }).join("\n");
    return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>@page{size:A4 portrait;margin:10mm;}*{margin:0;padding:0;box-sizing:border-box;}body{background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact;}img{width:100%;}</style></head><body>${pages}</body></html>`;
  }

  private dataUriToBytes(dataUri: string): Uint8Array {
    const base64 = dataUri.split(",")[1] || "";
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  private async downloadBlob(blob: Blob, fileName: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- WEB: PNG — from canvas ----------
  private async exportWebImage(students: StudentIDCardData[], fileName: string): Promise<string> {
    if (typeof document === "undefined" || !students?.length) return "";
    const pngs = await this.renderAllCardsToPngs(students);
    if (!pngs.length) return "";
    // If 1 page, download that PNG directly. If multiple, stitch vertically into one PNG so behaviour matches old export.
    if (pngs.length === 1) {
      const blob = await (await fetch(pngs[0])).blob();
      await this.downloadBlob(blob, fileName);
      return pngs[0];
    }
    // Stitch pages
    const imgs = await Promise.all(pngs.map(p => this.loadWebImage(p)));
    const w = imgs[0]?.width || 0;
    const h = imgs.reduce((sum, im) => sum + (im?.height || 0), 0);
    const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    let y = 0;
    for (const im of imgs) { if (im) { ctx.drawImage(im, 0, y); y += im.height; } }
    const dataUrl = canvas.toDataURL("image/png");
    const blob = await (await fetch(dataUrl)).blob();
    await this.downloadBlob(blob, fileName);
    return dataUrl;
  }

  // ---------- WEB: PDF — SAME canvas PNGs embedded via pdf-lib, no re-layout ----------
  private async exportWebPDF(students: StudentIDCardData[], fileName: string): Promise<string> {
    if (typeof document === "undefined") return "";
    const pngs = await this.renderAllCardsToPngs(students);
    if (!pngs.length) return "";
    // A4 at 72dpi in pdf-lib points: 595.28 x 841.89, 10mm margin = 28.35pt
    const pdfDoc = await PDFDocument.create();
    const margin = 28.35;
    const pageW = 595.28; const pageH = 841.89;
    const availW = pageW - margin * 2;
    const availH = pageH - margin * 2;
    for (const png of pngs) {
      const bytes = this.dataUriToBytes(png);
      const img = await pdfDoc.embedPng(bytes);
      const scale = Math.min(availW / img.width, availH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const page = pdfDoc.addPage([pageW, pageH]);
      page.drawImage(img, { x: margin + (availW - drawW) / 2, y: pageH - margin - drawH, width: drawW, height: drawH });
    }
    const pdfBytes = await pdfDoc.save();
    const blob = new Blob([pdfBytes as any], { type: "application/pdf" });
    await this.downloadBlob(blob, fileName);
    return fileName;
  }

  public async generateAndExportPDF(students: StudentIDCardData[]): Promise<void> {
    if (!students?.length) return;
    if (Platform.OS === "web") {
      await this.exportWebPDF(students, `Student_ID_Cards_${students.length}_${Date.now()}.pdf`);
    } else {
      // Native: no canvas, so PDF and Image both use the SAME generateHTML output
      try {
        const htmlContent = await this.generateHTML(students);
        const result = await Print.printToFileAsync({ html: htmlContent });
        if (result?.uri) {
          if (await Sharing.isAvailableAsync()) {
            await Sharing.shareAsync(result.uri, { UTI: "com.adobe.pdf", mimeType: "application/pdf", dialogTitle: `Download Student ID Cards (${students.length})` });
          }
        } else await Print.printAsync({ html: htmlContent });
      } catch (htmlErr) {
        console.error("Error exporting native PDF, falling back to printAsync:", htmlErr);
        const htmlContent = await this.generateHTML(students);
        await Print.printAsync({ html: htmlContent });
      }
    }
  }

  public async generateAndExportImage(students: StudentIDCardData[]): Promise<string> {
    if (!students?.length) return "";
    if (Platform.OS === "web") {
      return await this.exportWebImage(students, `Student_ID_Cards_${students.length}_${Date.now()}.png`);
    } else {
      // Native: use SAME HTML as PDF so Image == PDF (Print only produces PDF, share it as image export)
      try {
        const htmlContent = await this.generateHTML(students);
        const result = await Print.printToFileAsync({ html: htmlContent });
        if (result?.uri) {
          if (await Sharing.isAvailableAsync()) {
            await Sharing.shareAsync(result.uri, { UTI: "public.png", mimeType: "image/png", dialogTitle: `Download Student ID Cards Image` });
          }
        } else Print.printAsync({ html: htmlContent });
      } catch (err) {
        console.error("Error exporting native Image:", err);
        const htmlContent = await this.generateHTML(students);
        await Print.printAsync({ html: htmlContent });
      }
    }
    return "";
  }
}