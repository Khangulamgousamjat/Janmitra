import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Audio } from "expo-av";
import { Feather } from "@expo/vector-icons";
import type { LocaleCode } from "@janmitra/shared";
import { intakeService, type UploadableFile } from "@/services/intakeService";
import { Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

interface VoiceRecorderNativeProps {
  language: LocaleCode;
  onTranscript: (text: string) => void;
  onDetectedLanguage?: (lang: LocaleCode) => void;
  /** Upload raw voice note to the grievance draft so officers can play & listen (WhatsApp-style). */
  onAudioRecorded?: (file: UploadableFile) => Promise<void>;
  /** Optional callback when user taps Remove on the recorded preview. */
  onAudioRemoved?: () => void;
  compact?: boolean;
}

const VOICE_COPY = {
  en: {
    idle: "Record Voice Note (Send to Officer)",
    idleShort: "Voice Note",
    stop: "Stop",
    busy: "Transcribing…",
    uploading: "Attaching voice note for the officer…",
    attachedBadge: "Attached — Officer can listen",
    added: "Transcript added & voice note saved for the officer.",
    addedOnlyText: "Voice note transcribed — review or edit text below.",
    attachedOnly: "Voice note saved for the officer — speech unclear, please type a short summary.",
    attachFailed: "Could not upload voice note audio — tap record to retry.",
    denied: "Microphone permission denied — please allow mic access or type below.",
    empty: "No clear speech detected — please re-record closer to the mic or type below.",
    play: "Play",
    stopPlay: "Stop",
    remove: "Remove",
    previewLabel: "Voice Note for Officer",
  },
  hi: {
    idle: "वॉइस नोट रिकॉर्ड करें (अधिकारी को भेजें)",
    idleShort: "वॉइस नोट",
    stop: "रोकें",
    busy: "टेक्स्ट बन रहा है…",
    uploading: "वॉइस नोट अधिकारी के लिए जोड़ा जा रहा है…",
    attachedBadge: "जुड़ गया — अधिकारी सुन सकते हैं",
    added: "आवाज़ का टेक्स्ट जोड़ा गया और वॉइस नोट अधिकारी के लिए सुरक्षित है।",
    addedOnlyText: "वॉइस नोट लिख दिया गया है — नीचे जाँचें या बदलें।",
    attachedOnly: "वॉइस नोट सुरक्षित है — आवाज़ स्पष्ट नहीं थी, कृपया संक्षिप्त विवरण लिखें।",
    attachFailed: "ऑडियो अपलोड विफल — कृपया पुनः रिकॉर्ड करें।",
    denied: "माइक्रोफ़ोन अनुमति नहीं मिली — कृपया अनुमति दें या नीचे लिखें।",
    empty: "स्पष्ट आवाज़ नहीं मिली — कृपया माइक के पास बोलें या नीचे लिखें।",
    play: "सुनें",
    stopPlay: "रोकें",
    remove: "हटाएँ",
    previewLabel: "अधिकारी के लिए वॉइस नोट",
  },
  mr: {
    idle: "व्हॉइस नोट रेकॉर्ड करा (अधिकाऱ्यांना पाठवा)",
    idleShort: "व्हॉइस नोट",
    stop: "थांबवा",
    busy: "मजकूर तयार होत आहे…",
    uploading: "व्हॉइस नोट अधिकाऱ्यांसाठी जोडली जात आहे…",
    attachedBadge: "जोडले — अधिकारी ऐकू शकतात",
    added: "आवाजातील मजकूर जोडला व व्हॉइस नोट अधिकाऱ्यांसाठी जतन केली आहे.",
    addedOnlyText: "व्हॉइस नोट लिहिले गेले आहे — खाली तपासा किंवा बदला.",
    attachedOnly: "व्हॉइस नोट जतन केली — स्पष्ट आवाज आला नाही, कृपया थोडक्यात लिहा.",
    attachFailed: "ऑडिओ अपलोड अयशस्वी — कृपया पुन्हा रेकॉर्ड करा.",
    denied: "मायक्रोफोन परवानगी नाही — कृपया परवानगी द्या किंवा खाली लिहा.",
    empty: "स्पष्ट आवाज आढळला नाही — कृपया जवळून बोला किंवा खाली लिहा.",
    play: "ऐका",
    stopPlay: "थांबवा",
    remove: "काढा",
    previewLabel: "अधिकाऱ्यांसाठी व्हॉइस नोट",
  },
} as const;

/** Speech-tuned mono 16kHz AAC preset (crystal-clear for HI/MR STT, tiny fast uploads). */
const VOICE_RECORDING_OPTIONS: Audio.RecordingOptions = {
  isMeteringEnabled: false,
  android: {
    extension: ".m4a",
    outputFormat: Audio.AndroidOutputFormat.MPEG_4,
    audioEncoder: Audio.AndroidAudioEncoder.AAC,
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 32000,
  },
  ios: {
    extension: ".m4a",
    outputFormat: Audio.IOSOutputFormat.MPEG4AAC,
    audioQuality: Audio.IOSAudioQuality.MEDIUM,
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 32000,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {
    mimeType: "audio/webm",
    bitsPerSecond: 32000,
  },
};

function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Echo-Free WhatsApp-Style Native Voice Note Recorder (expo-av):
 * - Switches Audio mode cleanly between recording & speaker playback (prevents echo & quiet earpiece).
 * - Compact mono 16kHz/32kbps AAC .m4a for fast Hindi/Marathi/English STT.
 * - Uploads raw voice note via onAudioRecorded so officers can play & listen.
 * - Handles backend script_warning cleanly without inserting garbled transcripts.
 */
export function VoiceRecorderNative({
  language,
  onTranscript,
  onDetectedLanguage,
  onAudioRecorded,
  onAudioRemoved,
  compact = false,
}: VoiceRecorderNativeProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const copy = VOICE_COPY[language] ?? VOICE_COPY.en;

  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [savedDuration, setSavedDuration] = useState(0);
  const [lastUri, setLastUri] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [attachState, setAttachState] = useState<"idle" | "uploading" | "attached" | "error">("idle");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [transcribing, setTranscribing] = useState(false);

  const recordingRef = useRef<Audio.Recording | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);

  const unloadSound = async () => {
    const s = soundRef.current;
    soundRef.current = null;
    if (s) {
      try {
        await s.stopAsync();
      } catch {
        // ignore
      }
      try {
        await s.unloadAsync();
      } catch {
        // ignore
      }
    }
    if (mountedRef.current) setIsPlaying(false);
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) clearInterval(timerRef.current);
      if (recordingRef.current) {
        void recordingRef.current.stopAndUnloadAsync().catch(() => {});
        recordingRef.current = null;
      }
      if (soundRef.current) {
        void soundRef.current.unloadAsync().catch(() => {});
        soundRef.current = null;
      }
    };
  }, []);

  const startRecording = async () => {
    setStatusMsg(null);
    setIsError(false);
    await unloadSound();

    const perm = await Audio.requestPermissionsAsync();
    if (!perm.granted) {
      setIsError(true);
      setStatusMsg(copy.denied);
      return;
    }

    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: false,
      });
      const created = await Audio.Recording.createAsync(VOICE_RECORDING_OPTIONS);
      recordingRef.current = created.recording;
      setSeconds(0);
      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setIsError(true);
      setStatusMsg(copy.empty);
      setIsRecording(false);
    }
  };

  const stopAndProcess = async () => {
    const rec = recordingRef.current;
    if (!rec) return;
    recordingRef.current = null;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const capturedSeconds = Math.max(1, seconds);
    setIsRecording(false);
    setTranscribing(true);
    setStatusMsg(onAudioRecorded ? copy.uploading : copy.busy);
    setIsError(false);

    let uri: string | null = null;
    try {
      await rec.stopAndUnloadAsync();
      uri = rec.getURI();
      // Immediately switch audio routing back to clean speaker playback mode (prevents echo)
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: false,
      }).catch(() => {});
    } catch {
      if (mountedRef.current) {
        setTranscribing(false);
        setIsError(true);
        setStatusMsg(copy.empty);
      }
      return;
    }

    if (!uri) {
      if (mountedRef.current) {
        setTranscribing(false);
        setIsError(true);
        setStatusMsg(copy.empty);
      }
      return;
    }

    const file: UploadableFile = {
      uri,
      name: `voice-note-${Date.now()}.m4a`,
      mimeType: "audio/mp4",
    };

    if (mountedRef.current) {
      setLastUri(uri);
      setSavedDuration(capturedSeconds);
    }

    let attachedOk = false;
    let attachFailed = false;
    if (onAudioRecorded) {
      if (mountedRef.current) setAttachState("uploading");
      try {
        await onAudioRecorded(file);
        attachedOk = true;
        if (mountedRef.current) setAttachState("attached");
      } catch {
        attachFailed = true;
        if (mountedRef.current) setAttachState("error");
      }
    }

    try {
      if (mountedRef.current) setStatusMsg(copy.busy);
      const res = await intakeService.transcribeAudioDetailed(file, language);
      const clean = (res.transcript || "").trim();
      if (!mountedRef.current) return;
      if (clean && !res.script_warning) {
        if (res.detected_language && onDetectedLanguage) {
          onDetectedLanguage(res.detected_language);
        }
        onTranscript(clean);
        setIsError(false);
        setStatusMsg(onAudioRecorded && attachedOk ? copy.added : attachFailed ? copy.attachFailed : copy.addedOnlyText);
      } else {
        setIsError(!attachedOk);
        setStatusMsg(
          onAudioRecorded && attachedOk
            ? copy.attachedOnly
            : attachFailed
              ? copy.attachFailed
              : copy.empty,
        );
      }
    } catch (err) {
      if (!mountedRef.current) return;
      if (onAudioRecorded && attachedOk) {
        setIsError(false);
        setStatusMsg(copy.attachedOnly);
      } else if (attachFailed) {
        setIsError(true);
        setStatusMsg(copy.attachFailed);
      } else {
        setIsError(true);
        setStatusMsg(err instanceof Error ? err.message : copy.empty);
      }
    } finally {
      if (mountedRef.current) setTranscribing(false);
    }
  };

  const togglePlayback = async () => {
    if (!lastUri) return;
    if (isPlaying) {
      await unloadSound();
      return;
    }
    try {
      await unloadSound();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });
      const { sound } = await Audio.Sound.createAsync(
        { uri: lastUri },
        { shouldPlay: true },
      );
      soundRef.current = sound;
      if (mountedRef.current) setIsPlaying(true);
      sound.setOnPlaybackStatusUpdate((st) => {
        if (st.isLoaded && st.didJustFinish) {
          void unloadSound();
        }
      });
    } catch {
      if (mountedRef.current) {
        setIsPlaying(false);
        setIsError(true);
        setStatusMsg("Could not play back recording.");
      }
    }
  };

  const handleRemove = async () => {
    await unloadSound();
    setLastUri(null);
    setSavedDuration(0);
    setAttachState("idle");
    setStatusMsg(null);
    setIsError(false);
    onAudioRemoved?.();
  };

  return (
    <View
      style={[
        styles.box,
        { backgroundColor: colors.bgGingerCream, borderColor: colors.borderSubtle },
      ]}
    >
      <View style={styles.row}>
        <Pressable
          disabled={transcribing}
          onPress={() => void (isRecording ? stopAndProcess() : startRecording())}
          accessibilityRole="button"
          accessibilityState={{ disabled: transcribing, busy: transcribing }}
          style={({ pressed }) => [
            styles.voiceBtn,
            {
              backgroundColor: isRecording ? colors.statusDanger : colors.surface,
              borderColor: isRecording ? colors.statusDanger : colors.primary,
              opacity: transcribing ? 0.85 : pressed ? 0.88 : 1,
            },
          ]}
        >
          {transcribing ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Feather
              name={isRecording ? "square" : "mic"}
              size={15}
              color={isRecording ? "#FFFFFF" : colors.primary}
            />
          )}
          <Text
            numberOfLines={1}
            style={[
              styles.btnLabel,
              tabularNums,
              {
                color: isRecording ? "#FFFFFF" : colors.textPrimary,
                fontFamily: resolveFont(fontsLoaded, "latoBold"),
              },
            ]}
          >
            {transcribing
              ? copy.busy
              : isRecording
                ? `${copy.stop} (${fmtDuration(seconds)})`
                : compact
                  ? copy.idleShort
                  : copy.idle}
          </Text>
        </Pressable>
      </View>

      {/* WhatsApp-Style Voice Note Preview Card */}
      {lastUri && !isRecording && (
        <View
          style={[
            styles.waCard,
            {
              backgroundColor: colors.statusSuccessBg,
              borderColor: colors.statusSuccessBorder,
            },
          ]}
        >
          <View style={styles.waTop}>
            <View style={styles.waLeft}>
              <Feather name="volume-2" size={14} color={colors.statusSuccess} />
              <Text
                style={[
                  styles.waTitle,
                  tabularNums,
                  { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                ]}
              >
                {`${copy.previewLabel} · ${fmtDuration(savedDuration)}`}
              </Text>
            </View>
            {attachState === "uploading" ? (
              <ActivityIndicator size="small" color={colors.statusSuccess} />
            ) : attachState === "attached" ? (
              <View style={styles.waBadge}>
                <Feather name="check-circle" size={12} color={colors.statusSuccess} />
                <Text
                  style={[
                    styles.waBadgeTxt,
                    { color: colors.statusSuccess, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                  ]}
                >
                  {copy.attachedBadge}
                </Text>
              </View>
            ) : attachState === "error" ? (
              <Feather name="alert-circle" size={14} color={colors.statusDanger} />
            ) : null}
          </View>

          <View style={styles.waActions}>
            <Pressable
              onPress={() => void togglePlayback()}
              accessibilityRole="button"
              style={[
                styles.playBtn,
                { backgroundColor: colors.statusSuccess },
              ]}
            >
              <Feather name={isPlaying ? "square" : "play"} size={13} color="#FFFFFF" />
              <Text style={[styles.playTxt, { fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                {isPlaying ? copy.stopPlay : copy.play}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleRemove()}
              hitSlop={8}
              accessibilityRole="button"
              style={[styles.removeBtn, { borderColor: colors.borderStrong }]}
            >
              <Feather name="trash-2" size={13} color={colors.statusDanger} />
              <Text
                style={[
                  styles.removeTxt,
                  { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                ]}
              >
                {copy.remove}
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {statusMsg ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[
            styles.note,
            {
              color: isError ? colors.statusDanger : colors.textSecondary,
              fontFamily: resolveFont(fontsLoaded, "latoRegular"),
            },
          ]}
        >
          {statusMsg}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  voiceBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 40,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    paddingHorizontal: 14,
  },
  btnLabel: {
    fontSize: 13,
  },
  waCard: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  waTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  waLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  waTitle: {
    fontSize: 12.5,
  },
  waBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  waBadgeTxt: {
    fontSize: 11,
  },
  waActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  playBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  playTxt: {
    color: "#FFFFFF",
    fontSize: 12,
  },
  removeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: "#FFFFFF",
  },
  removeTxt: {
    fontSize: 12,
  },
  note: {
    fontSize: 12,
    lineHeight: 17,
  },
});
