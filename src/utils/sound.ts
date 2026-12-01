import { publicUrl } from './publicUrl';

let audioCtx: AudioContext | null = null;
type SoundEffectKey = 'stone' | 'capture' | 'pass' | 'new-game';

const MIN_SOUND_INTERVAL_MS = 50;
const lastSoundTimeByKey = new Map<SoundEffectKey, number>();

/** KaTrain 官方實錄落子與提子音效清單（源自 sanderland/katrain，MIT 授權） */
export const KATRAIN_STONE_SOUND_FILES = [
  'katrain/sounds/stone1.wav',
  'katrain/sounds/stone2.wav',
  'katrain/sounds/stone3.wav',
  'katrain/sounds/stone4.wav',
  'katrain/sounds/stone5.wav',
] as const;

export const KATRAIN_CAPTURE_SOUND_FILE = 'katrain/sounds/capturing.wav';

let stoneBuffers: AudioBuffer[] = [];
let captureBuffer: AudioBuffer | null = null;
let preloadStarted = false;
let lastStoneBufferIndex = -1;

export interface SoundInitError {
  message: string;
  backend: 'web-audio';
  platform: string;
}

let onSoundInitError: ((error: SoundInitError) => void) | null = null;
let soundFailureReported = false;

export const setSoundInitErrorHandler = (handler: ((error: SoundInitError) => void) | null): void => {
  onSoundInitError = handler;
};

export const resetSoundFailureReport = (): void => {
  soundFailureReported = false;
  lastSoundTimeByKey.clear();
};

const formatSoundError = (error: unknown): string => (
  error instanceof Error && error.message ? error.message : 'Unknown audio error'
);

const getPlatformLabel = (): string => {
  try {
    return typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown';
  } catch {
    return 'unknown';
  }
};

const reportSoundError = (message: string): void => {
  if (soundFailureReported) return;
  if (!onSoundInitError) return;
  soundFailureReported = true;
  onSoundInitError({
    message,
    backend: 'web-audio',
    platform: getPlatformLabel(),
  });
};

const getSoundNow = (): number => {
  try {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  } catch {
    return Date.now();
  }
};

const shouldSkipRepeatedSound = (key: SoundEffectKey): boolean => {
  const now = getSoundNow();
  const last = lastSoundTimeByKey.get(key);
  if (last !== undefined && now - last < MIN_SOUND_INTERVAL_MS) return true;
  lastSoundTimeByKey.set(key, now);
  return false;
};

const getAudioContextConstructor = (): typeof AudioContext | null => {
  if (typeof window === 'undefined') return null; // Handle SSR/Test environment
  try {
    const audioWindow = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    return audioWindow.AudioContext || audioWindow.webkitAudioContext || null;
  } catch (error) {
    reportSoundError(`Browser audio API is blocked: ${formatSoundError(error)}`);
    return null;
  }
};

const getAudioContext = () => {
  if (audioCtx) return audioCtx;

  const AudioContextCtor = getAudioContextConstructor();
  if (!AudioContextCtor) {
    if (typeof window !== 'undefined') {
      reportSoundError('Browser audio API is not available.');
    }
    return null;
  }

  try {
    audioCtx = new AudioContextCtor();
    return audioCtx;
  } catch (error) {
    audioCtx = null;
    reportSoundError(`Could not initialize browser audio: ${formatSoundError(error)}`);
    return null;
  }
};

/** 非同步下載並解碼單一 WAV 音檔；失敗時靜默退回合成備援，不影響下棋。 */
const decodeAudioSample = async (ctx: AudioContext, relativePath: string): Promise<AudioBuffer | null> => {
  if (typeof fetch !== 'function' || typeof ctx.decodeAudioData !== 'function') return null;
  try {
    const response = await fetch(publicUrl(relativePath));
    if (!response.ok) return null;
    const arrayBuffer = await response.arrayBuffer();
    return await ctx.decodeAudioData(arrayBuffer);
  } catch {
    return null;
  }
};

/** 預載 KaTrain 5 組落子樣本與提子樣本至記憶體，確保實際落子時零延遲播放。 */
const preloadKaTrainSounds = (ctx: AudioContext): void => {
  if (preloadStarted) return;
  if (typeof fetch !== 'function' || typeof ctx.decodeAudioData !== 'function') return;
  preloadStarted = true;

  void Promise.all(KATRAIN_STONE_SOUND_FILES.map((file) => decodeAudioSample(ctx, file))).then((decoded) => {
    const valid = decoded.filter((buf): buf is AudioBuffer => buf !== null);
    if (valid.length > 0 && audioCtx === ctx) {
      stoneBuffers = valid;
    }
  });

  void decodeAudioSample(ctx, KATRAIN_CAPTURE_SOUND_FILE).then((decoded) => {
    if (decoded && audioCtx === ctx) {
      captureBuffer = decoded;
    }
  });
};

/**
 * 預先建立 AudioContext 並預載 KaTrain 落子音檔，避免第一手落子出現音訊裝置啟動卡頓。
 */
export const warmAudioContext = (): void => {
  const ctx = getAudioContext();
  if (ctx) preloadKaTrainSounds(ctx);
};

const playWithSoundErrorHandling = (play: (ctx: AudioContext) => void, ctx: AudioContext): void => {
  try {
    play(ctx);
  } catch (error) {
    reportSoundError(`Could not play browser audio: ${formatSoundError(error)}`);
  }
};

const resumeContext = (): { ctx: AudioContext; resumePromise?: Promise<void> } | null => {
  const ctx = getAudioContext();
  let state: AudioContextState | null = null;
  try {
    state = ctx?.state ?? null;
  } catch (error) {
    reportSoundError(`Could not read browser audio state: ${formatSoundError(error)}`);
    return null;
  }
  if (ctx && state === 'suspended') {
    try {
      const resumePromise = ctx.resume();
      void resumePromise.catch((error: unknown) => {
        reportSoundError(`Could not resume browser audio: ${formatSoundError(error)}`);
      });
      return { ctx, resumePromise };
    } catch (error) {
      reportSoundError(`Could not resume browser audio: ${formatSoundError(error)}`);
      return null;
    }
  }
  return ctx ? { ctx } : null;
};

const runSound = (key: SoundEffectKey, play: (ctx: AudioContext) => void) => {
  if (shouldSkipRepeatedSound(key)) return;
  const audio = resumeContext();
  if (!audio) return;
  if (audio.resumePromise) {
    void audio.resumePromise
      .then(() => playWithSoundErrorHandling(play, audio.ctx))
      .catch(() => undefined);
    return;
  }
  playWithSoundErrorHandling(play, audio.ctx);
};

/** 隨機挑選一個與上一手不同的 KaTrain 落子樣本，避免重複聽感。 */
const pickStoneBuffer = (): AudioBuffer | null => {
  if (stoneBuffers.length === 0) return null;
  if (stoneBuffers.length === 1) return stoneBuffers[0]!;
  let idx = Math.floor(Math.random() * stoneBuffers.length);
  if (idx === lastStoneBufferIndex) {
    idx = (idx + 1) % stoneBuffers.length;
  }
  lastStoneBufferIndex = idx;
  return stoneBuffers[idx]!;
};

const playBufferSample = (
  ctx: AudioContext,
  buffer: AudioBuffer,
  volume: number,
  playbackRate = 1,
): void => {
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffer;
  if (source.playbackRate) {
    source.playbackRate.value = playbackRate;
  }
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start(ctx.currentTime);
};

/**
 * 備援木質棋子撞擊聲（僅在 WAV 樣本尚未解碼完成或離線無快取時使用）：
 * 結合短促帶通濾波雜訊（棋子撞擊瞬態）與低頻木板共振衰減，避免刺耳電子音。
 */
const playFallbackWoodenClick = (ctx: AudioContext, startTime: number, volume: number): void => {
  const hasRichNodes =
    typeof ctx.createBuffer === 'function'
    && typeof ctx.createBufferSource === 'function'
    && typeof ctx.createBiquadFilter === 'function'
    && typeof ctx.sampleRate === 'number'
    && ctx.sampleRate > 0;

  if (hasRichNodes) {
    const duration = 0.028;
    const frameCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const noiseBuffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      const env = Math.exp((-i / frameCount) * 8);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650 + Math.random() * 250, startTime);
    filter.Q.setValueAtTime(1.8, startTime);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(volume * 0.9, startTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(startTime);
  }

  // 低頻木板共振（沉穩短促，與一般電子嗶聲不同）
  const osc = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(240 + Math.random() * 35, startTime);
  osc.frequency.exponentialRampToValueAtTime(92, startTime + 0.045);

  bodyGain.gain.setValueAtTime(volume * 0.45, startTime);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.045);

  osc.connect(bodyGain);
  bodyGain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + 0.048);
};

export const playStoneSound = () => {
  runSound('stone', (ctx) => {
    preloadKaTrainSounds(ctx);
    const sample = pickStoneBuffer();
    if (sample && typeof ctx.createBufferSource === 'function') {
      const rate = 0.97 + Math.random() * 0.06;
      const volume = 0.85 + Math.random() * 0.15;
      playBufferSample(ctx, sample, volume, rate);
      return;
    }
    playFallbackWoodenClick(ctx, ctx.currentTime, 0.55);
  });
};

export const playCaptureSound = (count: number) => {
  runSound('capture', (ctx) => {
    preloadKaTrainSounds(ctx);
    if (captureBuffer && typeof ctx.createBufferSource === 'function') {
      playBufferSample(ctx, captureBuffer, 0.9, 0.98 + Math.random() * 0.04);
      return;
    }
    const clicks = Math.max(1, Math.min(count, 4));
    const now = ctx.currentTime;
    for (let i = 0; i < clicks; i++) {
      playFallbackWoodenClick(ctx, now + i * 0.045 + Math.random() * 0.02, 0.35);
    }
  });
};

export const playPassSound = () => {
  runSound('pass', (ctx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.35);

    gain.gain.setValueAtTime(0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + 0.35);

    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  });
};

export const playNewGameSound = () => {
  runSound('new-game', (ctx) => {
    const now = ctx.currentTime;
    [440, 554, 659].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      const startTime = now + i * 0.09;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.18, startTime);
      gain.gain.exponentialRampToValueAtTime(0.005, startTime + 0.28);

      osc.start(startTime);
      osc.stop(startTime + 0.28);
    });
  });
};

export const resetAudioContextForTests = (): void => {
  audioCtx = null;
  stoneBuffers = [];
  captureBuffer = null;
  preloadStarted = false;
  lastStoneBufferIndex = -1;
  onSoundInitError = null;
  resetSoundFailureReport();
};
