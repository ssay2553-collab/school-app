import React, { memo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, TextInput } from "react-native";
import SVGIcon from "../SVGIcon";
import { VIBE } from "./ExtraClassesFeeConstants";
import { SHADOWS } from "../../constants/theme";

interface StudentRowProps {
  item: any;
  existingRecord: any;
  isAbsent: boolean;
  canEdit: boolean;
  overrideAmount?: string;
  onMarkPaid: (uid: string, override?: string) => void;
  onMarkNotPaid: (uid: string) => void;
  onSetOverride: (uid: string, amount: string | undefined) => void;
  showToast: (props: { message: string; type: "success" | "error" | "info" | "warning" }) => void;
  isSelected: boolean;
  onToggleSelection: (uid: string) => void;
  isSelectionMode: boolean;
  onOpenPaymentModal?: (item: any) => void;
}

const StudentRow = memo(({
  item,
  existingRecord,
  isAbsent,
  canEdit,
  overrideAmount,
  onMarkPaid,
  onMarkNotPaid,
  onSetOverride,
  showToast,
  isSelected,
  onToggleSelection,
  isSelectionMode,
  onOpenPaymentModal,
}: StudentRowProps) => {
  const isPaid = existingRecord?.extraPaid === true;
  const isAdvanceCovered = existingRecord?.isAdvanceCovered === true;
  const hasArrears = (item.dailyArrears || 0) > 0;

  return (
    <TouchableOpacity
      style={[
        styles.studentCard,
        isPaid && styles.studentCardPaid,
        isAbsent && styles.studentCardAbsent,
        isSelected && styles.studentCardSelected,
      ]}
      onPress={() => {
        if (isSelectionMode) {
          onToggleSelection(item.uid);
        }
      }}
      onLongPress={() => {
        if (canEdit && !isSelectionMode) {
          if (onOpenPaymentModal) {
            onOpenPaymentModal(item);
          } else {
            onToggleSelection(item.uid);
          }
        }
      }}
      activeOpacity={0.7}
    >
      <View style={styles.studentCardMain}>
        <TouchableOpacity
          onPress={() => onToggleSelection(item.uid)}
          style={{ paddingRight: 8, justifyContent: "center" }}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <SVGIcon
            name={isSelected ? "checkbox" : "square-outline"}
            size={22}
            color={isSelected ? VIBE.primary : "#94A3B8"}
          />
        </TouchableOpacity>
        <TouchableOpacity
            onPress={() => onToggleSelection(item.uid)}
            style={[
                styles.studentAvatar,
                isPaid && { backgroundColor: VIBE.success + "20" },
                isAbsent && { backgroundColor: VIBE.danger + "10" },
                isSelected && { backgroundColor: VIBE.primary, borderColor: VIBE.primary },
            ]}
        >
          <Text
              style={[
              styles.studentAvatarText,
              isPaid && { color: VIBE.success },
              isAbsent && { color: VIBE.danger },
              isSelected && { color: "#fff" },
              ]}
          >
              {item.fullName.charAt(0)}
          </Text>
        </TouchableOpacity>
        <View style={styles.studentInfo}>
          <View style={styles.studentNameRow}>
            <Text
              style={styles.studentName}
              numberOfLines={1}
            >
              {item.fullName}
            </Text>
            {hasArrears && (
              <View style={styles.arrearsBadge}>
                <Text style={styles.arrearsText}>Arrears: ₵{item.dailyArrears}</Text>
              </View>
            )}
          </View>
          <View style={styles.studentMetaRow}>
            <Text style={styles.studentClass}>
              {item.className}
            </Text>
            {isAbsent ? (
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: VIBE.danger + "15" },
                ]}
              >
                <Text
                  style={[
                    styles.statusBadgeText,
                    { color: VIBE.danger },
                  ]}
                >
                  Absent
                </Text>
              </View>
            ) : isAdvanceCovered ? (
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: "#8B5CF615" },
                ]}
              >
                <Text
                  style={[
                    styles.statusBadgeText,
                    { color: "#8B5CF6" },
                  ]}
                >
                  Advance Paid
                </Text>
              </View>
            ) : existingRecord &&
              (existingRecord.extraClassesFee || 0) > 0 ? (
              <View
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor: isPaid
                      ? VIBE.success + "15"
                      : VIBE.secondary + "15",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.statusBadgeText,
                    {
                      color: isPaid
                        ? VIBE.success
                        : VIBE.secondary,
                    },
                  ]}
                >
                  {isPaid ? "Paid" : "Recorded"}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>

      <View style={styles.studentActions}>
        <TouchableOpacity
          style={[
            styles.actionBtn,
            styles.actionBtnPaid,
            isPaid && styles.actionBtnActivePaid,
            (!canEdit || isAbsent || isAdvanceCovered) && { opacity: 0.5 },
          ]}
          onPress={() => {
            if (!canEdit) return;
            if (isAdvanceCovered) {
              showToast({
                message: "Advance Paid: Auto-assigned advance records cannot be modified.",
                type: "warning",
              });
              return;
            }
            if (isAbsent) {
              showToast({
                message: "Student is absent.",
                type: "error",
              });
              return;
            }
            onMarkPaid(item.uid, overrideAmount);
            onSetOverride(item.uid, undefined);
          }}
          onLongPress={() => {
            if (!canEdit || isAdvanceCovered) return;
            onSetOverride(item.uid, overrideAmount !== undefined ? undefined : "");
          }}
          disabled={!canEdit}
        >
          <SVGIcon
            name="checkmark"
            size={18}
            color={isPaid ? "#fff" : VIBE.success}
          />
          <Text
            style={[
              styles.actionBtnText,
              { color: isPaid ? "#fff" : VIBE.success },
            ]}
          >
            {isAdvanceCovered ? "Adv. Paid" : "Paid"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.actionBtn,
            styles.actionBtnUnpaid,
            existingRecord &&
              (existingRecord.extraClassesFee || 0) > 0 &&
              !isPaid &&
              styles.actionBtnActiveUnpaid,
            (!canEdit || isAbsent || isAdvanceCovered) && { opacity: 0.5 },
          ]}
          onPress={() => {
            if (!canEdit) return;
            if (isAdvanceCovered) {
              showToast({
                message: "Advance Paid: Auto-assigned advance records cannot be modified.",
                type: "warning",
              });
              return;
            }
            if (isAbsent) {
              showToast({
                message: "Student is absent.",
                type: "error",
              });
              return;
            }
            onMarkNotPaid(item.uid);
          }}
          disabled={!canEdit}
        >
          <SVGIcon
            name="close"
            size={18}
            color={
              existingRecord &&
              (existingRecord.extraClassesFee || 0) > 0 &&
              !isPaid
                ? "#fff"
                : VIBE.danger
            }
          />
          <Text
            style={[
              styles.actionBtnText,
              {
                color:
                  existingRecord &&
                  (existingRecord.extraClassesFee || 0) > 0 &&
                  !isPaid
                    ? "#fff"
                    : VIBE.danger,
              },
            ]}
          >
            Unpaid
          </Text>
        </TouchableOpacity>
      </View>

      {overrideAmount !== undefined && (
        <View style={styles.overrideContainer}>
          <TextInput
            value={overrideAmount}
            onChangeText={(val) => onSetOverride(item.uid, val)}
            placeholder="Override amount (₵)"
            keyboardType="numeric"
            style={styles.overrideInput}
            autoFocus
          />
        </View>
      )}
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  studentCard: {
    backgroundColor: VIBE.surface,
    borderRadius: 18,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: VIBE.border,
    ...SHADOWS.small,
  },
  studentCardSelected: {
    borderColor: VIBE.primary,
    backgroundColor: VIBE.primary + "05",
  },
  studentCardPaid: {
    borderColor: VIBE.success + "40",
    backgroundColor: VIBE.success + "05",
  },
  studentCardAbsent: {
    opacity: 0.8,
    backgroundColor: VIBE.bg,
  },
  studentCardMain: {
    flexDirection: "row",
    alignItems: "center",
  },
  studentAvatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: VIBE.primary + "10",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  studentAvatarText: { fontSize: 18, fontWeight: "900", color: VIBE.primary },
  studentInfo: { flex: 1 },
  studentName: { fontSize: 15, fontWeight: "700", color: VIBE.text, flex: 1 },
  studentNameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  arrearsBadge: {
    backgroundColor: VIBE.danger + "10",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: VIBE.danger + "30",
  },
  arrearsText: { fontSize: 10, fontWeight: "800", color: VIBE.danger },
  studentMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 2,
    gap: 8,
  },
  studentClass: { fontSize: 12, color: VIBE.muted, fontWeight: "500" },

  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
  },

  studentActions: {
    flexDirection: "row",
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: VIBE.border,
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
    borderWidth: 1,
  },
  actionBtnPaid: { borderColor: VIBE.success, backgroundColor: "#fff" },
  actionBtnUnpaid: { borderColor: VIBE.danger, backgroundColor: "#fff" },
  actionBtnActivePaid: { backgroundColor: VIBE.success },
  actionBtnActiveUnpaid: { backgroundColor: VIBE.danger },
  actionBtnText: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
  },

  overrideContainer: { marginTop: 12 },
  overrideInput: {
    backgroundColor: VIBE.bg,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: VIBE.text,
    borderWidth: 1,
    borderColor: VIBE.primary + "40",
    fontWeight: "600",
  },
});

export default StudentRow;
