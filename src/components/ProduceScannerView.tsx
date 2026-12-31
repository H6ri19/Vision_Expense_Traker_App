import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  KeyRound,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShoppingBasket,
  Sparkles,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import { api } from '../services/api';
import { CurrencyCode, DetectedFoodItem, FoodGroup } from '../types';
import {
  CURRENCY_META,
  formatMoney,
  fromUSD,
  toUSD,
} from '../utils/formatters';
import {
  FOOD_CATALOG,
  FOOD_GROUP_META,
  mapMobileNetPrediction,
  MappedClassification,
  matchFilenameToFood,
  renderSampleProduceImage,
  SAMPLE_PRODUCE_ITEMS,
  SampleProduceItem,
} from '../utils/produceClassifier';

// Lazy type for dynamically imported MobileNet model
type MobileNetModel = {
  classify: (
    img: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
    topk?: number
  ) => Promise<Array<{ className: string; probability: number }>>;
};

interface Props {
  currency: CurrencyCode;
  onLogBasketToBackend: (items: DetectedFoodItem[]) => Promise<void>;
}

export const ProduceScannerView: React.FC<Props> = ({ currency, onLogBasketToBackend }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const modelRef = useRef<MobileNetModel | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadedImgRef = useRef<HTMLImageElement | null>(null);
  const autoTimerRef = useRef<number | null>(null);

  const [modelStatus, setModelStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [modelError, setModelError] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState('');
  const [autoDetect, setAutoDetect] = useState(true);
  const [classifying, setClassifying] = useState(false);

  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [isSampleResult, setIsSampleResult] = useState(false);
  const [predictions, setPredictions] = useState<MappedClassification[]>([]);
  const [basket, setBasket] = useState<DetectedFoodItem[]>([]);
  const [manualPriceInput, setManualPriceInput] = useState('');
  const [uploadedFilename, setUploadedFilename] = useState('');
  const [engineLabel, setEngineLabel] = useState('On-Device MobileNet');
  const [quickPickQuery, setQuickPickQuery] = useState('');
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [geminiKey, setGeminiKey] = useState(() => {
    try {
      return window.localStorage.getItem('vision_gemini_api_key') ?? '';
    } catch {
      return '';
    }
  });

  const saveGeminiKey = (val: string) => {
    setGeminiKey(val);
    try {
      if (val.trim()) window.localStorage.setItem('vision_gemini_api_key', val.trim());
      else window.localStorage.removeItem('vision_gemini_api_key');
    } catch {
      // ignore
    }
  };

  // Load TensorFlow.js MobileNet lazily only when user actually needs real inference
  const ensureModel = useCallback(async (): Promise<MobileNetModel | null> => {
    if (modelRef.current) return modelRef.current;
    setModelStatus('loading');
    setModelError('');
    try {
      const tf = await import('@tensorflow/tfjs');
      await tf.ready();
      const mobilenet = await import('@tensorflow-models/mobilenet');
      const loaded = await mobilenet.load({ version: 2, alpha: 0.5 });
      modelRef.current = loaded;
      setModelStatus('ready');
      return loaded;
    } catch (err) {
      setModelStatus('error');
      setModelError(
        err instanceof Error
          ? `Could not load AI vision model: ${err.message}. You can still test the scanner with the sample items below.`
          : 'Could not load AI vision model (check your internet connection). Sample items still work offline.'
      );
      return null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (autoTimerRef.current !== null) {
      window.clearInterval(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  // Preload lightweight MobileNet v2 (alpha 0.5) in background on mount
  useEffect(() => {
    void ensureModel();
    return () => {
      stopCamera();
    };
  }, [ensureModel, stopCamera]);

  const resizeForInference = (
    el: HTMLVideoElement | HTMLImageElement,
    maxDim = 256
  ): HTMLCanvasElement => {
    const canvas = document.createElement('canvas');
    const w = el instanceof HTMLVideoElement ? el.videoWidth || 640 : el.naturalWidth || el.width || 256;
    const h = el instanceof HTMLVideoElement ? el.videoHeight || 480 : el.naturalHeight || el.height || 256;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    canvas.width = Math.max(64, Math.round(w * scale));
    canvas.height = Math.max(64, Math.round(h * scale));
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
    return canvas;
  };

  const classifyElement = useCallback(
    async (el: HTMLVideoElement | HTMLImageElement, fileHintName = '') => {
      setClassifying(true);
      try {
        const model = await ensureModel();
        const fileMatch = fileHintName ? matchFilenameToFood(fileHintName) : null;
        if (!model) {
          if (fileMatch) {
            setPredictions([fileMatch]);
            setEngineLabel('Filename Hint');
            setManualPriceInput(fromUSD(fileMatch.estimatedPriceUSD, currency).toFixed(2));
          }
          return;
        }
        const inputCanvas = resizeForInference(el, 256);
        const raw = await model.classify(inputCanvas, 4);
        const mapped = raw.map((p) => mapMobileNetPrediction(p.className, p.probability));
        const topMatched = mapped[0]?.matchedCatalog;

        // If MobileNet missed an item (like "onion" which isn't in ImageNet-1000)
        // promote a matching filename hint to the top slot so the user gets the right item!
        if (!topMatched && fileMatch) {
          setPredictions([fileMatch, ...mapped.slice(0, 3)]);
          setEngineLabel('Vision + Filename Match');
          setManualPriceInput(fromUSD(fileMatch.estimatedPriceUSD, currency).toFixed(2));
        } else {
          setPredictions(mapped);
          setEngineLabel('On-Device MobileNet');
          if (mapped[0]) {
            setManualPriceInput(fromUSD(mapped[0].estimatedPriceUSD, currency).toFixed(2));
          }
        }
        setIsSampleResult(false);
      } catch {
        // Ignore transient frame errors when video stream stops mid-inference
      } finally {
        setClassifying(false);
      }
    },
    [ensureModel, currency]
  );

  const startCamera = useCallback(
    async (mode: 'environment' | 'user' = facingMode) => {
      setCameraError('');
      setPreviewSrc(null);
      setIsSampleResult(false);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Your browser does not support camera access here. Use "Upload Photo" or the sample items below.'
        );
        return;
      }

      stopCamera();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
        void ensureModel();
      } catch {
        setCameraError(
          'Camera permission denied or no webcam found. Allow camera access in your browser, upload a photo, or try a sample item below.'
        );
      }
    },
    [facingMode, stopCamera, ensureModel]
  );

  // Live auto-detection loop
  useEffect(() => {
    if (!cameraActive || !autoDetect) {
      if (autoTimerRef.current !== null) {
        window.clearInterval(autoTimerRef.current);
        autoTimerRef.current = null;
      }
      return;
    }

    let busy = false;
    autoTimerRef.current = window.setInterval(() => {
      if (busy || !videoRef.current || videoRef.current.readyState < 2) return;
      if (modelStatus === 'loading' || modelStatus === 'error') return;
      busy = true;
      void classifyElement(videoRef.current).finally(() => {
        busy = false;
      });
    }, 1100);

    return () => {
      if (autoTimerRef.current !== null) {
        window.clearInterval(autoTimerRef.current);
        autoTimerRef.current = null;
      }
    };
  }, [cameraActive, autoDetect, modelStatus, classifyElement]);

  const handleFlipCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraActive) {
      void startCamera(next);
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    stopCamera();
    setUploadedFilename(file.name);
    setPredictions([]);
    setIsSampleResult(false);
    setModelError('');

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewSrc(reader.result);
      }
    };
    reader.readAsDataURL(file);

    // 1. Try high-accuracy Gemini Vision API via Python backend if configured
    if (geminiKey.trim()) {
      setClassifying(true);
      setEngineLabel('Gemini Vision AI');
      try {
        const res = await api.identifyFoodVision(file, geminiKey.trim());
        if (res.configured && res.item) {
          setPredictions([res.item]);
          setManualPriceInput(fromUSD(res.item.estimatedPriceUSD, currency).toFixed(2));
          setClassifying(false);
          return;
        }
      } catch (err) {
        setModelError(
          err instanceof Error
            ? err.message
            : 'Gemini Vision failed — falling back to on-device MobileNet.'
        );
      }
      setClassifying(false);
    }

    // 2. Fallback: image onLoad triggers fast resized MobileNet + filename hint
    setUploadedFilename(file.name);
  };

  const handleTrySample = (sample: SampleProduceItem) => {
    stopCamera();
    const imgUrl = renderSampleProduceImage(sample);
    setPreviewSrc(imgUrl);
    setIsSampleResult(true);
    setClassifying(true);
    setPredictions([]);

    window.setTimeout(() => {
      const primary = mapMobileNetPrediction(sample.rawLabel, sample.confidence);
      const altPool = SAMPLE_PRODUCE_ITEMS.filter(
        (s) => s.id !== sample.id && s.group === sample.group
      );
      const runnersUp = altPool.slice(0, 2).map((s, i) =>
        mapMobileNetPrediction(s.rawLabel, Math.max(0.03, 0.08 - i * 0.03))
      );
      const list = [primary, ...runnersUp];
      setPredictions(list);
      setManualPriceInput(fromUSD(primary.estimatedPriceUSD, currency).toFixed(2));
      setClassifying(false);
    }, 450);
  };

  const handleAddToBasket = (item: MappedClassification, overridePrice?: number) => {
    const meta = FOOD_GROUP_META[item.group];
    const unitUSD =
      overridePrice !== undefined && !isNaN(overridePrice) && overridePrice >= 0
        ? toUSD(overridePrice, currency)
        : item.estimatedPriceUSD;

    setBasket((prev) => {
      const existing = prev.find((b) => b.label === item.name && b.group === item.group);
      if (existing) {
        return prev.map((b) =>
          b.id === existing.id
            ? { ...b, quantity: b.quantity + 1, estimatedPriceUSD: unitUSD }
            : b
        );
      }
      return [
        ...prev,
        {
          id: `food-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: item.name,
          rawLabel: item.rawLabel,
          group: item.group,
          confidence: item.confidence,
          estimatedPriceUSD: unitUSD,
          unit: item.unit,
          tip: item.tip,
          emoji: item.emoji,
          color: meta.color,
          quantity: 1,
        },
      ];
    });
  };

  const basketTotalUSD = basket.reduce(
    (sum, item) => sum + item.estimatedPriceUSD * item.quantity,
    0
  );

  const handleLogBasket = async () => {
    if (basket.length === 0) return;
    await onLogBasketToBackend(basket);
    setBasket([]);
  };

  const topPred = predictions[0];
  const topMeta = topPred ? FOOD_GROUP_META[topPred.group] : null;

  return (
    <div className="animate-fade-in-up space-y-6">
      {/* Intro Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 p-5 text-white shadow-lg shadow-emerald-600/15 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm">
            <Camera className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-base font-bold sm:text-lg">
              Food, Produce & Meat Camera Identifier
            </h2>
            <p className="mt-0.5 text-xs text-emerald-50">
              Point your camera at any vegetable, fruit, meat, or seafood — AI identifies it privately in your browser and estimates cost.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 backdrop-blur-sm ${
              modelStatus === 'ready'
                ? 'bg-white/25 text-white'
                : modelStatus === 'loading'
                  ? 'bg-amber-400/30 text-white'
                  : 'bg-white/15 text-emerald-50'
            }`}
          >
            {modelStatus === 'loading' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {modelStatus === 'ready' && <CheckCircle2 className="h-3.5 w-3.5" />}
            {modelStatus === 'ready'
              ? 'AI Model Ready'
              : modelStatus === 'loading'
                ? 'Loading Vision AI...'
                : 'On-Device MobileNet v2'}
          </span>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Left 2 cols: Camera Viewport + Predictions */}
        <div className="space-y-5 xl:col-span-2">
          {/* Viewport Card */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                {!cameraActive ? (
                  <button
                    onClick={() => void startCamera()}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.98]"
                  >
                    <Camera className="h-4 w-4" />
                    Start Live Camera
                  </button>
                ) : (
                  <>
                    <button
                      onClick={stopCamera}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-rose-700"
                    >
                      <CameraOff className="h-4 w-4" />
                      Stop Camera
                    </button>
                    <button
                      onClick={() => {
                        if (videoRef.current) void classifyElement(videoRef.current);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-indigo-700"
                    >
                      <Zap className="h-3.5 w-3.5" />
                      Snap & Identify
                    </button>
                    <button
                      onClick={handleFlipCamera}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      title="Switch front/back camera"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Flip
                    </button>
                  </>
                )}

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload Photo
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f);
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowKeyBox((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    geminiKey.trim()
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                  title="Upgrade accuracy with Gemini Vision API key"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {geminiKey.trim() ? 'Gemini AI Active' : 'Boost AI Accuracy'}
                </button>
              </div>

              {showKeyBox && (
                <div className="mt-2 flex w-full flex-col gap-2 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 text-xs dark:border-indigo-900/50 dark:bg-indigo-500/10 sm:flex-row sm:items-center">
                  <div className="flex-1">
                    <p className="font-bold text-indigo-800 dark:text-indigo-200">
                      Gemini Vision API Key (Optional — identifies Onion, Garlic, Indian veggies, Meat cuts &amp; more with 95%+ accuracy)
                    </p>
                    <input
                      type="password"
                      placeholder="Paste free Gemini API key (stored locally in your browser)"
                      value={geminiKey}
                      onChange={(e) => saveGeminiKey(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowKeyBox(false)}
                    className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Done
                  </button>
                </div>
              )}

              {cameraActive && (
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={autoDetect}
                    onChange={(e) => setAutoDetect(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Auto-Detect
                </label>
              )}
            </div>

            {/* Camera / Preview Canvas */}
            <div className="relative flex min-h-[340px] items-center justify-center bg-slate-950">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`max-h-[420px] w-full object-cover ${
                  cameraActive ? 'block' : 'hidden'
                }`}
              />

              {!cameraActive && previewSrc && (
                <img
                  ref={uploadedImgRef}
                  src={previewSrc}
                  alt="Food item to identify"
                  onLoad={() => {
                    if (!isSampleResult && !geminiKey.trim() && uploadedImgRef.current) {
                      void classifyElement(uploadedImgRef.current, uploadedFilename);
                    }
                  }}
                  className="max-h-[420px] w-full object-contain"
                />
              )}

              {!cameraActive && !previewSrc && (
                <div className="flex flex-col items-center px-6 py-12 text-center text-slate-300">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-800/90 text-emerald-400">
                    <Camera className="h-8 w-8" />
                  </div>
                  <p className="text-base font-bold text-white">
                    Ready to identify groceries
                  </p>
                  <p className="mt-1.5 max-w-md text-xs text-slate-400">
                    Tap <strong className="text-white">Start Live Camera</strong> to point at vegetables, fruits, chicken, beef, fish, or pantry items — or upload a photo / click a sample item below.
                  </p>
                </div>
              )}

              {/* Live Overlay HUD Badge */}
              {(cameraActive || previewSrc) && topPred && topMeta && (
                <div className="pointer-events-none absolute left-4 right-4 top-4 flex items-start justify-between gap-2">
                  <div className="rounded-xl bg-slate-950/75 px-3.5 py-2.5 text-white shadow-lg backdrop-blur-md">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl leading-none">{topPred.emoji}</span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold">{topPred.name}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${topMeta.badgeClass}`}
                          >
                            {topPred.group}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-300">
                          {topPred.confidence}% confidence
                          {isSampleResult ? ' • Sample preview' : ` • ${engineLabel}`}
                        </p>
                      </div>
                    </div>
                  </div>
                  {classifying && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/75 px-3 py-1.5 text-[11px] font-semibold text-emerald-300 backdrop-blur-md">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Scanning
                    </span>
                  )}
                </div>
              )}

              {/* Animated view corners while camera is running */}
              {cameraActive && (
                <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-white/25">
                  <span className="absolute -left-0.5 -top-0.5 h-6 w-6 rounded-tl-xl border-l-4 border-t-4 border-emerald-400" />
                  <span className="absolute -right-0.5 -top-0.5 h-6 w-6 rounded-tr-xl border-r-4 border-t-4 border-emerald-400" />
                  <span className="absolute -bottom-0.5 -left-0.5 h-6 w-6 rounded-bl-xl border-b-4 border-l-4 border-emerald-400" />
                  <span className="absolute -bottom-0.5 -right-0.5 h-6 w-6 rounded-br-xl border-b-4 border-r-4 border-emerald-400" />
                </div>
              )}
            </div>

            {/* Camera / Model Errors */}
            {(cameraError || modelError) && (
              <div className="border-t border-amber-200 bg-amber-50 px-5 py-3 text-xs font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-500/10 dark:text-amber-300">
                {cameraError || modelError}
              </div>
            )}

            {/* Quick Sample Buttons */}
            <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-800/40">
              <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
                Try Instant Sample Items (Vegetable, Fruit & Meat)
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
                {SAMPLE_PRODUCE_ITEMS.map((sample) => {
                  const meta = FOOD_GROUP_META[sample.group];
                  return (
                    <button
                      key={sample.id}
                      onClick={() => handleTrySample(sample)}
                      className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2.5 text-center transition hover:border-emerald-400 hover:shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:hover:border-emerald-500"
                    >
                      <span className="text-2xl leading-none">{sample.emoji}</span>
                      <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                        {sample.label}
                      </span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${meta.bgClass} ${meta.textClass}`}
                      >
                        {sample.group.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Detection Details Card */}
          {topPred && topMeta && (
            <div
              className={`rounded-2xl border bg-white p-5 shadow-card dark:bg-slate-900 ${topMeta.borderClass}`}
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3.5">
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-3xl ${topMeta.bgClass}`}
                  >
                    {topPred.emoji}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                        {topPred.name}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${topMeta.badgeClass}`}
                      >
                        {topPred.group}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {topPred.confidence}%
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {topPred.tip}
                    </p>
                  </div>
                </div>

                {/* Add to basket with editable unit price */}
                <div className="flex shrink-0 items-center gap-2">
                  <div className="relative w-28">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      {CURRENCY_META[currency].symbol}
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={manualPriceInput}
                      onChange={(e) => setManualPriceInput(e.target.value)}
                      className="tabular-nums w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-6 pr-2 text-xs font-bold text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      title={`Price per ${topPred.unit}`}
                    />
                  </div>
                  <button
                    onClick={() => handleAddToBasket(topPred, parseFloat(manualPriceInput))}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.98]"
                  >
                    <Plus className="h-4 w-4" />
                    Add to Basket
                  </button>
                </div>
              </div>

              {/* Runner-up predictions */}
              {predictions.length > 1 && (
                <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Other Matches
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {predictions.slice(1, 4).map((p, idx) => {
                      const pm = FOOD_GROUP_META[p.group];
                      return (
                        <button
                          key={`${p.rawLabel}-${idx}`}
                          onClick={() => handleAddToBasket(p)}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-left text-xs transition hover:border-emerald-400 hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span>{p.emoji}</span>
                            <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                              {p.name}
                            </span>
                          </span>
                          <span className={`shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${pm.bgClass} ${pm.textClass}`}>
                            {p.confidence}%
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quick manual correction picker (great for Onion, Tomato, regional veggies, etc.) */}
              <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Wrong item? Pick exact vegetable, fruit or meat
                </p>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Type e.g. onion, tomato, garlic, chicken, potato..."
                    value={quickPickQuery}
                    onChange={(e) => setQuickPickQuery(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                {quickPickQuery.trim().length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {FOOD_CATALOG.filter(
                      (c) =>
                        c.name.toLowerCase().includes(quickPickQuery.trim().toLowerCase()) ||
                        c.keywords.some((k) => k.includes(quickPickQuery.trim().toLowerCase()))
                    )
                      .slice(0, 8)
                      .map((entry) => (
                        <button
                          key={entry.key}
                          onClick={() => {
                            const chosen: MappedClassification = {
                              name: entry.name,
                              rawLabel: entry.name,
                              group: entry.group,
                              confidence: 100,
                              estimatedPriceUSD: entry.estimatedPriceUSD,
                              unit: entry.unit,
                              tip: entry.tip,
                              emoji: entry.emoji,
                              matchedCatalog: true,
                            };
                            setPredictions([chosen]);
                            setManualPriceInput(
                              fromUSD(entry.estimatedPriceUSD, currency).toFixed(2)
                            );
                            setEngineLabel('Manual Selection');
                            setQuickPickQuery('');
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                        >
                          <span>{entry.emoji}</span>
                          {entry.name}
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Col: Smart Grocery Basket + Supported Groups */}
        <div className="space-y-5">
          {/* Grocery Basket Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <ShoppingBasket className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Scanned Grocery Basket
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {basket.length} item{basket.length === 1 ? '' : 's'} queued
                  </p>
                </div>
              </div>
              {basket.length > 0 && (
                <button
                  onClick={() => setBasket([])}
                  className="text-xs font-semibold text-slate-400 hover:text-rose-500"
                >
                  Clear
                </button>
              )}
            </div>

            {basket.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center dark:border-slate-800 dark:bg-slate-800/30">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Your basket is empty
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Identify a vegetable, fruit, or meat item and click &quot;Add to Basket&quot; to log your whole grocery trip as one expense.
                </p>
              </div>
            ) : (
              <>
                <div className="max-h-[300px] space-y-2.5 overflow-y-auto pr-1">
                  {basket.map((item) => {
                    const m = FOOD_GROUP_META[item.group];
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-800/50"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="text-xl leading-none">{item.emoji}</span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                              {item.label}
                            </p>
                            <span
                              className={`inline-block rounded-full px-1.5 py-0.5 text-[9px] font-bold ${m.bgClass} ${m.textClass}`}
                            >
                              {item.group}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="flex items-center rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                            <button
                              onClick={() =>
                                setBasket((prev) =>
                                  prev
                                    .map((b) =>
                                      b.id === item.id
                                        ? { ...b, quantity: b.quantity - 1 }
                                        : b
                                    )
                                    .filter((b) => b.quantity > 0)
                                )
                              }
                              className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-5 text-center font-mono text-[11px] font-bold">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() =>
                                setBasket((prev) =>
                                  prev.map((b) =>
                                    b.id === item.id
                                      ? { ...b, quantity: b.quantity + 1 }
                                      : b
                                  )
                                )
                              }
                              className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="tabular-nums w-14 text-right text-xs font-bold text-slate-900 dark:text-white">
                            {formatMoney(item.estimatedPriceUSD * item.quantity, currency)}
                          </span>
                          <button
                            onClick={() =>
                              setBasket((prev) => prev.filter((b) => b.id !== item.id))
                            }
                            className="text-slate-400 hover:text-rose-500"
                            title="Remove item"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Estimated Total
                    </span>
                    <span className="tabular-nums text-lg font-extrabold text-slate-900 dark:text-white">
                      {formatMoney(basketTotalUSD, currency)}
                    </span>
                  </div>
                  <button
                    onClick={() => void handleLogBasket()}
                    className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-700 active:scale-[0.98]"
                  >
                    Log Basket to Table &amp; Expenses
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Supported Categories Guide */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              What Vision Can Detect
            </h3>
            <div className="space-y-2.5 text-xs">
              {(
                [
                  {
                    group: 'Vegetable' as FoodGroup,
                    examples: 'Broccoli, Cauliflower, Cabbage, Bell Pepper, Cucumber, Zucchini, Tomato, Carrot, Potato, Mushroom, Corn, Pumpkin',
                  },
                  {
                    group: 'Fruit' as FoodGroup,
                    examples: 'Apple, Banana, Orange, Lemon, Strawberry, Pineapple, Pomegranate, Fig, Grape, Mango, Watermelon, Avocado',
                  },
                  {
                    group: 'Meat & Seafood' as FoodGroup,
                    examples: 'Beef/Steak, Chicken/Poultry, Pork/Bacon, Salmon/Fish, Shrimp/Prawns, Crab/Lobster',
                  },
                  {
                    group: 'Bakery & Pantry' as FoodGroup,
                    examples: 'Bread/Baguette, Eggs, Cheese/Dairy, Prepared Meals',
                  },
                ]
              ).map(({ group, examples }) => {
                const m = FOOD_GROUP_META[group];
                return (
                  <div
                    key={group}
                    className={`rounded-xl border p-3 ${m.bgClass} ${m.borderClass}`}
                  >
                    <p className={`font-bold ${m.textClass}`}>{group}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {examples}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
