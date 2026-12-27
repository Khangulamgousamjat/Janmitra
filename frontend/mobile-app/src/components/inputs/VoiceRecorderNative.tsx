import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Audio } from "expo-av";
import { Feather } from "@expo/vector-icons";
import type { LocaleCode } from "@janmitra/shared";
import { ActionButton } from "@/components/inputs/ActionButton";
import { AutoText } from "@/components/ui/AutoText";
import { intakeService } from "@/services/intakeService";
import { Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

interface VoiceRecorderNativeProps {
  language: LocaleCode;
  onTranscript: (text: string) => void;
  onDetectedLanguage?: (lang: LocaleCode) => void;
}

/**
 * Native voice note recorder (expo-av -> POST /api/v1/intake/transcribe Whisper API).
 * - Requests Microphone permission STRICTLY on user tap (MOB-B09).
 * - Graceful manual typing fallback whenever permission denied or Whisper unavailable.
 */
export function VoiceRecorderNative({
  language,
  onTranscript,
  onDetectedLanguage,
}: VoiceRecorderNativeProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [lastUri, setLastUri] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recording) {
        void recording.stopAndUnloadAsync().catch(() => {});
      }
    };
  }, [recording]);

  const startRecording = async () => {
    setStatusMsg(null);
    setIsError(false);
    const perm = await Audio.requestPermissionsAsync();
    if (!perm.granted) {
      setIsError(true);
      setStatusMsg("Microphone permission denied — please type your complaint below.");
      return;
    }
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
    });
    const created = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
    setRecording(created.recording);
    setSeconds(0);
    timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
  };

  const stopAndTranscribe = async () => {
    if (!recording) return;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setTranscribing(true);
    setStatusMsg("Transcribing voice note…");
    setIsError(false);
    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setRecording(null);
      if (!uri) {
        setIsError(true);
        setStatusMsg("No audio captured — please retry or type below.");
        return;
      }
      setLastUri(uri);
      const res = await intakeService.transcribeAudioDetailed(
        { uri, name: "voice-note.m4a", mimeType: "audio/m4a" },
        language,
      );
      if (res.transcript.trim()) {
        if (res.detected_language && onDetectedLanguage) {
          onDetectedLanguage(res.detected_language);
        }
        onTranscript(res.transcript.trim());
        setStatusMsg("Voice note transcribed — review or edit text below.");
      } else {
        setIsError(true);
        setStatusMsg("No clear speech detected — please retry or type below.");
      }
    } catch (err) {
      setIsError(true);
      setStatusMsg(
        err instanceof Error
          ? err.message
          : "Voice transcription unavailable — please type your complaint below.",
      );
    } finally {
      setTranscribing(false);
    }
  };

  const playLastRecording = async () => {
    if (!lastUri) return;
    try {
      const { sound } = await Audio.Sound.createAsync({ uri: lastUri });
      await sound.playAsync();
      sound.setOnPlaybackStatusUpdate((st) => {
        if (st.isLoaded && st.didJustFinish) {
          void sound.unloadAsync();
        }
      });
    } catch {
      setIsError(true);
      setStatusMsg("Could not play back recording.");
    }
  };

  return (
    <View
      style={[
        styles.box,
        { backgroundColor: colors.bgGingerCream, borderColor: colors.borderSubtle },
      ]}
    >
      <View style={styles.row}>
        <ActionButton
          variant={recording ? "destructive" : "outline"}
          size="sm"
          isLoading={transcribing}
          onAction={recording ? stopAndTranscribe : startRecording}
        >
          <Feather name={recording ? "square" : "mic"} size={14} color={recording ? "#FFFFFF" : colors.primary} />
          <AutoText
            style={[
              styles.btnLabel,
              tabularNums,
              {
                color: recording ? "#FFFFFF" : colors.textPrimary,
                fontFamily: resolveFont(fontsLoaded, "latoBold"),
              },
            ]}
          >
            {recording ? `Stop (${seconds}s)` : "Voice Note (optional)"}
          </AutoText>
        </ActionButton>

        {lastUri && !recording && (
          <ActionButton variant="ghost" size="sm" onPress={() => void playLastRecording()}>
            <Feather name="play" size={14} color={colors.primary} />
            <Text style={[styles.btnLabel, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
              Play
            </Text>
          </ActionButton>
        )}
      </View>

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
    padding: 12,
    gap: 8,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  btnLabel: {
    fontSize: 13,
  },
  note: {
    fontSize: 12,
    lineHeight: 17,
  },
});
