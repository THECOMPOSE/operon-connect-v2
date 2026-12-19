import { useEffect, useRef, useState } from "react";
import {
  Headphones,
  HeadphoneOff,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Video,
  VideoOff,
  Volume2,
} from "lucide-react";
import { Avatar } from "./Avatar.tsx";
import { SOUNDBOARD_ITEMS, playSoundboardEffect } from "../lib/sounds.ts";
import type { Channel, UserProfile, VoiceParticipant } from "../types.ts";

interface VoiceRoomProps {
  channel: Channel;
  participants: VoiceParticipant[];
  usersMap: Map<string, UserProfile>;
  meId: string;
  myState: VoiceParticipant | null;
  onJoin: (quality: "1080p60" | "1440p60" | "4k60") => void;
  onLeave: () => void;
  onUpdateState: (patch: Partial<VoiceParticipant>) => void;
  onPlaySound: (soundId: string) => void;
}

export function VoiceRoom({
  channel,
  participants,
  usersMap,
  meId,
  myState,
  onJoin,
  onLeave,
  onUpdateState,
  onPlaySound,
}: VoiceRoomProps) {
  const [quality, setQuality] = useState<"1080p60" | "1440p60" | "4k60">("4k60");
  const [speaking, setSpeaking] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [screenActive, setScreenActive] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);

  const micStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const camVideoRef = useRef<HTMLVideoElement | null>(null);
  const inThisChannel = myState?.channelId === channel.id;

  // Real Web Audio microphone activity detector when joined & unmuted
  useEffect(() => {
    if (!inThisChannel || myState?.muted) {
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      setSpeaking(false);
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let audioCtx: AudioContext | null = null;

    navigator.mediaDevices
      ?.getUserMedia({ audio: { noiseSuppression: true, echoCancellation: true } })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        micStreamRef.current = stream;
        audioCtx = new AudioContext();
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        const source = audioCtx.createMediaStreamSource(stream);
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          setSpeaking(sum / data.length > 14);
          rafId = requestAnimationFrame(tick);
        };
        tick();
      })
      .catch(() => {
        setMediaError("Microphone access unavailable — joined in listen mode.");
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      void audioCtx?.close();
    };
  }, [inThisChannel, myState?.muted]);

  // Attach streams to video elements
  useEffect(() => {
    if (screenVideoRef.current && screenStreamRef.current) {
      screenVideoRef.current.srcObject = screenStreamRef.current;
    }
  }, [screenActive]);

  useEffect(() => {
    if (camVideoRef.current && camStreamRef.current) {
      camVideoRef.current.srcObject = camStreamRef.current;
    }
  }, [cameraActive]);

  useEffect(() => {
    return () => {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const toggleScreenShare = async () => {
    setMediaError(null);
    if (screenActive) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenActive(false);
      onUpdateState({ screenSharing: false });
      return;
    }
    try {
      const dims =
        quality === "4k60"
          ? { width: 3840, height: 2160, frameRate: 60 }
          : quality === "1440p60"
            ? { width: 2560, height: 1440, frameRate: 60 }
            : { width: 1920, height: 1080, frameRate: 60 };
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: dims,
        audio: true,
      });
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        setScreenActive(false);
        screenStreamRef.current = null;
        onUpdateState({ screenSharing: false });
      });
      screenStreamRef.current = stream;
      setScreenActive(true);
      onUpdateState({ screenSharing: true, streamQuality: quality });
    } catch {
      setMediaError("Screen share was cancelled or blocked by your browser.");
    }
  };

  const toggleCamera = async () => {
    setMediaError(null);
    if (cameraActive) {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
      setCameraActive(false);
      onUpdateState({ cameraOn: false });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      camStreamRef.current = stream;
      setCameraActive(true);
      onUpdateState({ cameraOn: true });
    } catch {
      setMediaError("Camera access was denied or unavailable.");
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[var(--bg-main)]">
      <div className="flex flex-1 flex-col items-center justify-center gap-6 overflow-y-auto p-6">
        {screenActive && (
          <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-black shadow-2xl">
            <video
              ref={screenVideoRef}
              autoPlay
              muted
              playsInline
              className="aspect-video w-full object-contain"
            />
            <div className="flex items-center justify-between bg-[var(--bg-sidebar)] px-4 py-2 text-xs text-[var(--ink-secondary)]">
              <span>Live screen preview · {quality.toUpperCase()}</span>
              <button
                type="button"
                onClick={() => void toggleScreenShare()}
                className="font-medium text-red-400 hover:text-red-300"
              >
                Stop Sharing
              </button>
            </div>
          </div>
        )}

        <div className="grid w-full max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {participants.map((p) => {
            const u = usersMap.get(p.userId);
            const isMe = p.userId === meId;
            return (
              <div
                key={p.userId}
                className="relative flex flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
              >
                {isMe && cameraActive ? (
                  <video
                    ref={camVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="mb-3 h-24 w-36 rounded-xl object-cover"
                  />
                ) : (
                  <div className="mb-3">
                    <Avatar
                      src={u?.avatar}
                      name={u?.displayName || "Member"}
                      size="lg"
                      frame={u?.avatarFrame || "none"}
                      speaking={isMe && speaking}
                    />
                  </div>
                )}
                <p className="text-sm font-semibold text-[var(--ink-primary)]">
                  {u?.displayName || "Member"}
                </p>
                <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  {p.muted ? "Muted" : p.deafened ? "Deafened" : p.screenSharing ? `Streaming ${p.streamQuality}` : "Connected"}
                </p>
              </div>
            );
          })}

          {participants.length === 0 && (
            <div className="col-span-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-12 text-center">
              <Volume2 className="mx-auto mb-3 h-8 w-8 text-[var(--ink-muted)]" />
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                {channel.name}
              </h2>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                {channel.bitrateKbps} kbps HD voice · 4K 60fps screen share unlocked free
              </p>
            </div>
          )}
        </div>

        {mediaError && (
          <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {mediaError}
          </p>
        )}

        {inThisChannel && (
          <div className="w-full max-w-2xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-4">
            <p className="mb-2.5 text-xs font-medium text-[var(--ink-muted)]">
              Soundboard (Free for everyone)
            </p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {SOUNDBOARD_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playSoundboardEffect(item.id);
                    onPlaySound(item.id);
                  }}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-2 text-xs font-medium text-[var(--ink-primary)] transition hover:border-[var(--accent)] hover:bg-[var(--bg-hover)]"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-3.5">
        <div className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
          <span>Stream Quality</span>
          <div className="flex items-center gap-1 rounded-lg bg-[var(--bg-rail)] p-0.5">
            {(["1080p60", "1440p60", "4k60"] as const).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setQuality(q);
                  if (inThisChannel) onUpdateState({ streamQuality: q });
                }}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                  quality === q
                    ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]"
                }`}
              >
                {q.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!inThisChannel ? (
            <button
              type="button"
              onClick={() => onJoin(quality)}
              className="flex items-center gap-2 rounded-xl bg-[#2eb872] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#27a363]"
            >
              <Volume2 className="h-4 w-4" />
              <span>Join Voice</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onUpdateState({ muted: !myState?.muted })}
                className={`rounded-xl p-2.5 transition ${
                  myState?.muted
                    ? "bg-red-500/20 text-red-300"
                    : "bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                }`}
                aria-label={myState?.muted ? "Unmute" : "Mute"}
              >
                {myState?.muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => onUpdateState({ deafened: !myState?.deafened })}
                className={`rounded-xl p-2.5 transition ${
                  myState?.deafened
                    ? "bg-red-500/20 text-red-300"
                    : "bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                }`}
                aria-label={myState?.deafened ? "Undeafen" : "Deafen"}
              >
                {myState?.deafened ? <HeadphoneOff className="h-4 w-4" /> : <Headphones className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => void toggleCamera()}
                className={`rounded-xl p-2.5 transition ${
                  cameraActive
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                }`}
                aria-label="Toggle camera"
              >
                {cameraActive ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => void toggleScreenShare()}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
                  screenActive
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                <MonitorUp className="h-4 w-4" />
                <span>{screenActive ? "Stop Share" : "Share Screen"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  screenStreamRef.current?.getTracks().forEach((t) => t.stop());
                  camStreamRef.current?.getTracks().forEach((t) => t.stop());
                  setScreenActive(false);
                  setCameraActive(false);
                  onLeave();
                }}
                className="flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-red-500"
              >
                <PhoneOff className="h-4 w-4" />
                <span>Leave</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
