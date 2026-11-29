import { create } from "zustand";
import { persist } from "zustand/middleware";

interface NotificationsState {
  isSoundMuted: boolean;
  toggleSoundMute: () => void;
  setSoundMuted: (muted: boolean) => void;
  playOrderAlertChime: () => void;
}

export const useNotificationsStore = create<NotificationsState>()(
  persist(
    (set, get) => ({
      isSoundMuted: false,

      toggleSoundMute: () => {
        set({ isSoundMuted: !get().isSoundMuted });
      },

      setSoundMuted: (muted: boolean) => {
        set({ isSoundMuted: muted });
      },

      playOrderAlertChime: () => {
        if (get().isSoundMuted) return;

        try {
          const AudioContextClass =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          if (!AudioContextClass) return;

          const ctx = new AudioContextClass();
          const now = ctx.currentTime;

          // Note 1: E5 (659.25 Hz)
          const osc1 = ctx.createOscillator();
          const gain1 = ctx.createGain();
          osc1.type = "sine";
          osc1.frequency.setValueAtTime(659.25, now);
          gain1.gain.setValueAtTime(0.18, now);
          gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
          osc1.connect(gain1);
          gain1.connect(ctx.destination);
          osc1.start(now);
          osc1.stop(now + 0.35);

          // Note 2: A5 (880 Hz)
          const osc2 = ctx.createOscillator();
          const gain2 = ctx.createGain();
          osc2.type = "triangle";
          osc2.frequency.setValueAtTime(880, now + 0.12);
          gain2.gain.setValueAtTime(0.22, now + 0.12);
          gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
          osc2.connect(gain2);
          gain2.connect(ctx.destination);
          osc2.start(now + 0.12);
          osc2.stop(now + 0.6);
        } catch (e) {
          console.debug("Web Audio chime omitted or blocked by autoplay policy", e);
        }
      },
    }),
    {
      name: "sombs_notifications_settings",
    }
  )
);
