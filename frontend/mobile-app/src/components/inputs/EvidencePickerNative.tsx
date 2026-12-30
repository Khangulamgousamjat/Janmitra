import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { Feather } from "@expo/vector-icons";
import {
  checkEvidenceCount,
  EVIDENCE_LIMITS,
  type EvidenceItem,
} from "@janmitra/shared";
import { ActionButton } from "@/components/inputs/ActionButton";
import type { UploadableFile } from "@/services/intakeService";
import { Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

interface EvidencePickerNativeProps {
  items: EvidenceItem[];
  onUploadFile: (file: UploadableFile) => Promise<void>;
  onRemoveFile: (fileId: string) => Promise<void>;
}

/**
 * Native Evidence Uploader (APR-047 / MOB-B10):
 * - IDENTICAL for Guests (No Login) & Logged-In Citizens — ZERO login blockage!
 * - Enforces max 10 images (JPG/JPEG/PNG), 3 videos (MP4), 3 PDFs.
 * - Server MIME validation & malware scan badges shown per file.
 */
export function EvidencePickerNative({
  items,
  onUploadFile,
  onRemoveFile,
}: EvidencePickerNativeProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const imgCount = items.filter((i) => i.file_kind === "IMAGE").length;
  const vidCount = items.filter((i) => i.file_kind === "VIDEO").length;
  const pdfCount = items.filter((i) => i.file_kind === "PDF").length;
  const audioCount = items.filter((i) => i.file_kind === "AUDIO").length;

  const uploadSafe = async (file: UploadableFile) => {
    setBusy(true);
    setError(null);
    try {
      await onUploadFile(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please retry.");
    } finally {
      setBusy(false);
    }
  };

  const pickGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError("Photo/media permission denied.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      quality: 0.85,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    const isVideo = asset.type === "video";
    if (isVideo && !checkEvidenceCount("video", vidCount)) {
      setError(`Maximum ${EVIDENCE_LIMITS.maxVideos} MP4 videos allowed.`);
      return;
    }
    if (!isVideo && !checkEvidenceCount("image", imgCount)) {
      setError(`Maximum ${EVIDENCE_LIMITS.maxImages} images allowed.`);
      return;
    }
    await uploadSafe({
      uri: asset.uri,
      name: asset.fileName ?? (isVideo ? "evidence.mp4" : "evidence.jpg"),
      mimeType: asset.mimeType ?? (isVideo ? "video/mp4" : "image/jpeg"),
    });
  };

  const captureCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setError("Camera permission denied.");
      return;
    }
    if (!checkEvidenceCount("image", imgCount)) {
      setError(`Maximum ${EVIDENCE_LIMITS.maxImages} images allowed.`);
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.85 });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    await uploadSafe({
      uri: asset.uri,
      name: asset.fileName ?? "camera-photo.jpg",
      mimeType: asset.mimeType ?? "image/jpeg",
    });
  };

  const pickPdf = async () => {
    if (!checkEvidenceCount("pdf", pdfCount)) {
      setError(`Maximum ${EVIDENCE_LIMITS.maxPdfs} PDF files allowed.`);
      return;
    }
    const result = await DocumentPicker.getDocumentAsync({
      type: "application/pdf",
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    await uploadSafe({
      uri: asset.uri,
      name: asset.name ?? "document.pdf",
      mimeType: "application/pdf",
    });
  };

  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: colors.surface, borderColor: colors.borderStrong },
      ]}
    >
      <View style={styles.topRow}>
        <Text style={[styles.heading, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
          Evidence Attachments (Optional)
        </Text>
        <Text style={[styles.counters, tabularNums, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
          Images: {imgCount}/{EVIDENCE_LIMITS.maxImages} · Videos: {vidCount}/{EVIDENCE_LIMITS.maxVideos} · PDFs: {pdfCount}/{EVIDENCE_LIMITS.maxPdfs}
          {audioCount > 0 ? ` · Voice: ${audioCount}` : ""}
        </Text>
      </View>

      <Text style={[styles.sub, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
        Photos (JPG/PNG), MP4 videos, or PDFs — no login required. Server-side malware scanned.
      </Text>

      <View style={styles.btnRow}>
        <ActionButton variant="outline" size="sm" isLoading={busy} onPress={() => void captureCamera()}>
          <Feather name="camera" size={14} color={colors.primary} />
          <Text style={[styles.btnTxt, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
            Camera
          </Text>
        </ActionButton>
        <ActionButton variant="outline" size="sm" isLoading={busy} onPress={() => void pickGallery()}>
          <Feather name="image" size={14} color={colors.primary} />
          <Text style={[styles.btnTxt, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
            Gallery / Video
          </Text>
        </ActionButton>
        <ActionButton variant="outline" size="sm" isLoading={busy} onPress={() => void pickPdf()}>
          <Feather name="file-text" size={14} color={colors.primary} />
          <Text style={[styles.btnTxt, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
            PDF
          </Text>
        </ActionButton>
      </View>

      {error ? (
        <Text accessibilityLiveRegion="polite" style={[styles.err, { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
          {error}
        </Text>
      ) : null}

      {items.length > 0 && (
        <View style={styles.list}>
          {items.map((item) => {
            const rejected = item.scan_status === "REJECTED";
            const clean = item.scan_status === "CLEAN";
            const badgeColor = rejected
              ? colors.statusDanger
              : clean
                ? colors.statusSuccess
                : colors.statusWarning;
            const badgeLabel = rejected
              ? `Quarantined${item.quarantine_reason ? `: ${item.quarantine_reason}` : ""}`
              : clean
                ? "Verified Clean"
                : "Pending Scan";

            return (
              <View
                key={item.id}
                style={[
                  styles.fileRow,
                  { backgroundColor: colors.bgCream, borderColor: rejected ? colors.statusDangerBorder : colors.borderSubtle },
                ]}
              >
                <View style={styles.fileInfo}>
                  <Text
                    numberOfLines={1}
                    style={[styles.fileName, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}
                  >
                    {item.original_filename}
                  </Text>
                  <Text style={[styles.fileMeta, { color: badgeColor, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    {item.file_kind} · {badgeLabel}
                  </Text>
                </View>
                <Pressable
                  onPress={() => void onRemoveFile(item.id)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${item.original_filename}`}
                >
                  <Feather name="trash-2" size={16} color={colors.statusDanger} />
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: Radii.md,
    borderWidth: 1,
    borderStyle: "dashed",
    padding: 14,
    gap: 10,
  },
  topRow: {
    gap: 4,
  },
  heading: {
    fontSize: 14,
  },
  counters: {
    fontSize: 12,
  },
  sub: {
    fontSize: 12,
    lineHeight: 17,
  },
  btnRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  btnTxt: {
    fontSize: 12,
  },
  err: {
    fontSize: 12,
  },
  list: {
    gap: 8,
  },
  fileRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: Radii.sm,
    borderWidth: 1,
    padding: 10,
    gap: 10,
  },
  fileInfo: {
    flex: 1,
    gap: 2,
  },
  fileName: {
    fontSize: 13,
  },
  fileMeta: {
    fontSize: 11,
  },
});
