import {MusicMoodKey} from '../types/deals';

class AmbientStoreAudioPlayer {
  private ctx: AudioContext | null = null;
  private timerId: number | null = null;
  private masterGain: GainNode | null = null;
  private currentStoreId: string | null = null;
  private step = 0;

  public getPlayingStoreId(): string | null {
    return this.currentStoreId;
  }

  public stop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.masterGain && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
      } catch {
        // ignore audio context cleanup error
      }
    }
    this.currentStoreId = null;
    this.step = 0;
  }

  public toggleStoreMusic(
    storeId: string,
    mood: MusicMoodKey,
    bpm = 110,
    onStop?: () => void
  ): boolean {
    if (mood === 'none') return false;

    if (this.currentStoreId === storeId) {
      this.stop();
      return false;
    }

    this.stop();

    const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.16;
    this.masterGain.connect(this.ctx.destination);
    this.currentStoreId = storeId;
    this.step = 0;

    const beatMs = Math.round((60 / bpm) * 1000 / 2); // eighth-note pulse

    const chordsByMood: Record<Exclude<MusicMoodKey, 'none'>, number[][]> = {
      'deep-house': [
        [220.0, 261.63, 329.63, 392.0], // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [196.0, 246.94, 293.66, 349.23], // G7
        [164.81, 196.0, 246.94, 293.66], // Em7
      ],
      'lofi-beats': [
        [261.63, 329.63, 392.0, 493.88], // Cmaj7
        [220.0, 261.63, 329.63, 392.0], // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [196.0, 246.94, 293.66, 392.0], // G6
      ],
      'funk-afro': [
        [146.83, 220.0, 261.63, 329.63], // Dm9
        [196.0, 246.94, 293.66, 349.23], // G9
        [164.81, 246.94, 293.66, 392.0], // Em7
        [220.0, 277.18, 329.63, 392.0], // A7
      ],
      'ambient-chill': [
        [220.0, 329.63, 440.0],
        [196.0, 293.66, 392.0],
        [174.61, 261.63, 349.23],
        [164.81, 246.94, 329.63],
      ],
    };

    const chords = chordsByMood[mood];

    const playTick = () => {
      if (!this.ctx || !this.masterGain || this.currentStoreId !== storeId) return;
      const now = this.ctx.currentTime;
      const chord = chords[Math.floor(this.step / 8) % chords.length];

      // Play soft chord pad on bar start
      if (this.step % 8 === 0) {
        chord.forEach((freq) => {
          if (!this.ctx || !this.masterGain) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = mood === 'ambient-chill' ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, now);

          gain.gain.setValueAtTime(0.001, now);
          gain.gain.exponentialRampToValueAtTime(0.09, now + 0.08);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 1.55);
        });
      }

      // Subtle rhythmic pulse for groove moods
      if (mood !== 'ambient-chill' && this.step % 2 === 0) {
        const kick = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(mood === 'funk-afro' ? 130 : 105, now);
        kick.frequency.exponentialRampToValueAtTime(42, now + 0.11);
        kGain.gain.setValueAtTime(0.24, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        kick.connect(kGain);
        kGain.connect(this.masterGain);
        kick.start(now);
        kick.stop(now + 0.15);
      }

      this.step += 1;
      // Auto-stop after 24 seconds so preview never loops endlessly unattended
      if (this.step >= 64) {
        this.stop();
        onStop?.();
      }
    };

    playTick();
    this.timerId = window.setInterval(playTick, beatMs);
    return true;
  }
}

export const ambientPlayer = new AmbientStoreAudioPlayer();
