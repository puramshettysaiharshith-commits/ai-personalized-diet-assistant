import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Camera, CheckCircle2, Info, Loader2, Upload, VideoOff } from 'lucide-react';
import { api } from '../api';
import type { FoodItem, FoodPrediction, MealType } from '../types';
import { FoodImage } from './FoodImage';

interface FoodScannerViewProps {
  selectedDate: string;
  onMealLogged: () => void;
}

const SAMPLE_SCAN_URL = '/src/assets/images/scanner_sample_plate_1798186071984.jpg';

export function FoodScannerView({ selectedDate, onMealLogged }: FoodScannerViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [base64Data, setBase64Data] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [prediction, setPrediction] = useState<FoodPrediction | null>(null);
  const [disclaimer, setDisclaimer] = useState<string | null>(null);

  // Editable correction fields before saving to diary
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [mealName, setMealName] = useState('');
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [servingMultiplier, setServingMultiplier] = useState(1);
  const [overrideFoodId, setOverrideFoodId] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    api.getFoods().then((r) => setFoods(r.foods)).catch(() => {});
    return () => {
      stopCamera();
    };
  }, []);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  async function startCamera() {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera capture is not supported in this browser. Please upload a photo instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch {
      setCameraError('Camera access was blocked or unavailable. Upload an image file to continue.');
    }
  }

  function capturePhoto() {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(1280, video.videoWidth || 800);
    canvas.height = Math.round(((video.videoHeight || 600) / (video.videoWidth || 800)) * canvas.width);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    stopCamera();
    setPreviewUrl(dataUrl);
    setMimeType('image/jpeg');
    setBase64Data(dataUrl);
    setPrediction(null);
    setSaveMessage(null);
    setAnalyzeError(null);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed: Array<'image/jpeg' | 'image/png' | 'image/webp'> = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type as 'image/jpeg' | 'image/png' | 'image/webp')) {
      setAnalyzeError('Please select a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setAnalyzeError('Image must be under 8 MB.');
      return;
    }
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setPreviewUrl(result);
      setBase64Data(result);
      setMimeType(file.type as 'image/jpeg' | 'image/png' | 'image/webp');
      setPrediction(null);
      setAnalyzeError(null);
      setSaveMessage(null);
    };
    reader.readAsDataURL(file);
  }

  async function loadSampleImage() {
    stopCamera();
    setAnalyzeError(null);
    setSaveMessage(null);
    setPrediction(null);
    try {
      const res = await fetch(SAMPLE_SCAN_URL);
      if (!res.ok) throw new Error('Sample image could not be loaded.');
      const blob = await res.blob();
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        setPreviewUrl(result);
        setBase64Data(result);
        setMimeType('image/jpeg');
      };
      reader.readAsDataURL(blob);
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Unable to load sample meal image.');
    }
  }

  async function handleAnalyze() {
    if (!base64Data) return;
    setAnalyzing(true);
    setAnalyzeError(null);
    setSaveMessage(null);
    try {
      const res = await api.predictFood(base64Data, mimeType);
      setPrediction(res.prediction);
      setDisclaimer(res.disclaimer);
      setMealName(res.prediction.predictedFood);
      setServingMultiplier(1);
      setOverrideFoodId('');
      setNotes('');
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Unable to analyze this image.');
    } finally {
      setAnalyzing(false);
    }
  }

  const selectedCatalogFood = overrideFoodId ? foods.find((f) => f.id === overrideFoodId) ?? null : null;

  const activeNutrition = selectedCatalogFood
    ? {
        servingGrams: Math.round(selectedCatalogFood.servingGrams * servingMultiplier),
        calories: Math.round(selectedCatalogFood.calories * servingMultiplier),
        proteinG: Number((selectedCatalogFood.proteinG * servingMultiplier).toFixed(1)),
        carbsG: Number((selectedCatalogFood.carbsG * servingMultiplier).toFixed(1)),
        fatG: Number((selectedCatalogFood.fatG * servingMultiplier).toFixed(1)),
        fiberG: Number((selectedCatalogFood.fiberG * servingMultiplier).toFixed(1)),
        sugarG: Number((selectedCatalogFood.sugarG * servingMultiplier).toFixed(1)),
        sodiumMg: Math.round(selectedCatalogFood.sodiumMg * servingMultiplier),
        vitaminCMg: Number((selectedCatalogFood.vitaminCMg * servingMultiplier).toFixed(1)),
        ironMg: Number((selectedCatalogFood.ironMg * servingMultiplier).toFixed(1)),
        calciumMg: Math.round(selectedCatalogFood.calciumMg * servingMultiplier),
        potassiumMg: Math.round(selectedCatalogFood.potassiumMg * servingMultiplier),
      }
    : prediction
      ? {
          servingGrams: Math.round(prediction.estimatedServingGrams * servingMultiplier),
          calories: Math.round(prediction.nutritionEstimate.calories * servingMultiplier),
          proteinG: Number((prediction.nutritionEstimate.proteinG * servingMultiplier).toFixed(1)),
          carbsG: Number((prediction.nutritionEstimate.carbsG * servingMultiplier).toFixed(1)),
          fatG: Number((prediction.nutritionEstimate.fatG * servingMultiplier).toFixed(1)),
          fiberG: Number((prediction.nutritionEstimate.fiberG * servingMultiplier).toFixed(1)),
          sugarG: Number((prediction.nutritionEstimate.sugarG * servingMultiplier).toFixed(1)),
          sodiumMg: Math.round(prediction.nutritionEstimate.sodiumMg * servingMultiplier),
          vitaminCMg: Number((prediction.nutritionEstimate.vitaminCMg * servingMultiplier).toFixed(1)),
          ironMg: Number((prediction.nutritionEstimate.ironMg * servingMultiplier).toFixed(1)),
          calciumMg: Math.round(prediction.nutritionEstimate.calciumMg * servingMultiplier),
          potassiumMg: Math.round(prediction.nutritionEstimate.potassiumMg * servingMultiplier),
        }
      : null;

  async function handleLogMeal() {
    if (!prediction || !activeNutrition) return;
    if (!mealName.trim()) {
      setAnalyzeError('Please enter a meal name before logging.');
      return;
    }
    setSaving(true);
    setAnalyzeError(null);
    try {
      const wasCorrected =
        Boolean(selectedCatalogFood) || mealName.trim() !== prediction.predictedFood;
      await api.addMeal({
        foodId: selectedCatalogFood?.id ?? null,
        mealName: mealName.trim(),
        mealType,
        entryDate: selectedDate,
        servingMultiplier,
        ...activeNutrition,
        source: 'ai_scan',
        aiPredictedName: prediction.predictedFood,
        aiConfidence: prediction.overallConfidence,
        aiCorrected: wasCorrected,
        notes: notes.trim() || (wasCorrected ? 'User corrected prediction before logging' : 'Logged from photo analysis'),
      });
      setSaveMessage(`Saved "${mealName.trim()}" (${activeNutrition.calories} kcal) to ${selectedDate}.`);
      onMealLogged();
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Unable to save meal.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 page-enter">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Capture / Upload Panel */}
        <section className="rounded-xl border border-[#DCE6DC] bg-white p-6 lg:col-span-6">
          <h2 className="font-display text-lg font-semibold text-[#111915]">Upload or capture a meal photo</h2>
          <p className="mt-1 text-xs text-[#66786E]">
            Supports JPEG, PNG, or WebP images. Images are sent to the server-side vision model for recognition.
          </p>

          <div className="mt-4 overflow-hidden rounded-xl border border-[#DCE6DC] bg-[#F6F9F6] aspect-[4/3] relative flex items-center justify-center">
            {cameraActive ? (
              <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
            ) : previewUrl ? (
              <FoodImage src={previewUrl} alt="Selected meal ready for analysis" className="h-full w-full object-cover" />
            ) : (
              <div className="px-6 text-center">
                <Camera className="mx-auto h-8 w-8 text-[#66786E]" />
                <p className="mt-2 text-sm font-medium text-[#334139]">No meal photo selected</p>
                <p className="mt-1 text-xs text-[#66786E]">
                  Upload a photo, use your camera, or try the sample plate below.
                </p>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C5D4C5] bg-white px-3.5 py-2 text-xs font-semibold text-[#143624] hover:bg-[#EEF3EE] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload photo
            </button>

            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#C5D4C5] bg-white px-3.5 py-2 text-xs font-semibold text-[#143624] hover:bg-[#EEF3EE] cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
                Use camera
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer"
                >
                  Capture frame
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#C5D4C5] bg-white px-3.5 py-2 text-xs font-semibold text-[#4B5D53] hover:bg-[#EEF3EE] cursor-pointer"
                >
                  <VideoOff className="h-3.5 w-3.5" />
                  Stop
                </button>
              </>
            )}

            <button
              type="button"
              onClick={loadSampleImage}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE6DC] bg-[#F6F9F6] px-3.5 py-2 text-xs font-medium text-[#4B5D53] hover:bg-[#EEF3EE] cursor-pointer"
            >
              Try sample plate
            </button>
          </div>

          {cameraError && (
            <p className="mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              {cameraError}
            </p>
          )}

          <button
            type="button"
            onClick={handleAnalyze}
            disabled={!base64Data || analyzing}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-[#15803D] px-4 py-3 text-sm font-semibold text-white hover:bg-[#166534] transition-colors cursor-pointer disabled:opacity-50"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing meal image...
              </>
            ) : (
              'Analyze food photo'
            )}
          </button>

          {analyzeError && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800" role="alert">
              {analyzeError}
            </div>
          )}
        </section>

        {/* Results & Correction Panel */}
        <section className="rounded-xl border border-[#DCE6DC] bg-white p-6 lg:col-span-6">
          <h2 className="font-display text-lg font-semibold text-[#111915]">Recognition results</h2>

          {!prediction ? (
            <div className="mt-6 rounded-xl border border-dashed border-[#C5D4C5] bg-[#F6F9F6] p-8 text-center">
              <p className="text-sm font-medium text-[#334139]">Waiting for image analysis</p>
              <p className="mt-1 text-xs leading-relaxed text-[#66786E]">
                Upload or capture a food photo and click Analyze food photo to see detected items,
                confidence scores, estimated nutrients, and correction controls.
              </p>
            </div>
          ) : !prediction.isFoodImage ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
              <div className="font-semibold">This image does not appear to contain food</div>
              <p className="mt-1 text-xs leading-relaxed">{prediction.uncertaintyNote}</p>
            </div>
          ) : (
            <div className="mt-4 space-y-5">
              {/* Prediction header */}
              <div className="border-b border-[#EEF3EE] pb-4">
                <div className="text-xs font-medium text-[#15803D]">
                  Predicted meal · {Math.round(prediction.overallConfidence * 100)}% model confidence
                </div>
                <div className="mt-1 font-display text-xl font-bold text-[#111915]">
                  {prediction.predictedFood}
                </div>
                <p className="mt-1 text-xs text-[#66786E] tabular-nums">
                  Visual estimate: ~{prediction.estimatedServingGrams} g total portion
                  {prediction.alternatives.length > 0 && (
                    <>
                      {' · '}Alternatives:{' '}
                      {prediction.alternatives
                        .map((a) => `${a.label} (${Math.round(a.confidence * 100)}%)`)
                        .join(', ')}
                    </>
                  )}
                </p>
              </div>

              {/* Estimated vs Catalog switchable macros */}
              {activeNutrition && (
                <div>
                  <div className="flex items-baseline justify-between mb-2">
                    <span className="text-xs font-semibold text-[#334139]">
                      {selectedCatalogFood
                        ? 'Reference database values (user-corrected)'
                        : 'Visual model estimate (adjustable)'}
                    </span>
                    <span className="font-mono text-xs text-[#66786E] tabular-nums">
                      ~{activeNutrition.servingGrams} g
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-px overflow-hidden rounded-lg border border-[#DCE6DC] bg-[#DCE6DC]">
                    {[
                      { label: 'Calories', val: `${activeNutrition.calories}`, unit: 'kcal' },
                      { label: 'Protein', val: `${activeNutrition.proteinG}`, unit: 'g' },
                      { label: 'Carbs', val: `${activeNutrition.carbsG}`, unit: 'g' },
                      { label: 'Fat', val: `${activeNutrition.fatG}`, unit: 'g' },
                      { label: 'Fiber', val: `${activeNutrition.fiberG}`, unit: 'g' },
                    ].map((stat) => (
                      <div key={stat.label} className="bg-[#F6F9F6] p-2.5 text-center">
                        <div className="font-mono text-sm font-semibold text-[#111915] tabular-nums">{stat.val}</div>
                        <div className="text-[11px] text-[#66786E]">
                          {stat.label} ({stat.unit})
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-[#4B5D53] tabular-nums">
                    <span>Sugar {activeNutrition.sugarG} g</span>
                    <span>Sodium {activeNutrition.sodiumMg} mg</span>
                    <span>Vit C {activeNutrition.vitaminCMg} mg</span>
                    <span>Iron {activeNutrition.ironMg} mg</span>
                    <span>Calcium {activeNutrition.calciumMg} mg</span>
                    <span>Potassium {activeNutrition.potassiumMg} mg</span>
                  </div>
                </div>
              )}

              {/* Detected items breakdown */}
              {prediction.detectedItems.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-[#334139] mb-2">Detected plate components</h3>
                  <div className="divide-y divide-[#EEF3EE] rounded-lg border border-[#DCE6DC]">
                    {prediction.detectedItems.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                        <div>
                          <div className="font-medium text-[#111915]">{item.name}</div>
                          <div className="text-[#66786E] tabular-nums">
                            ~{Math.round(item.estimatedGrams)} g · {Math.round(item.confidence * 100)}% confidence
                            {item.matchedCatalogFood ? ` · Matches "${item.matchedCatalogFood.name}"` : ''}
                          </div>
                        </div>
                        <div className="font-mono text-[#334139] tabular-nums whitespace-nowrap">
                          {Math.round(item.calories)} kcal
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Honest uncertainty notice */}
              <div className="flex items-start gap-2 rounded-lg border border-[#DCE6DC] bg-[#F6F9F6] p-3 text-xs text-[#4B5D53]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                <div>
                  <p className="leading-relaxed">{prediction.uncertaintyNote}</p>
                  {disclaimer && <p className="mt-1 text-[#66786E]">{disclaimer}</p>}
                  {prediction.healthyTip && (
                    <p className="mt-1.5 font-medium text-[#143624]">Tip: {prediction.healthyTip}</p>
                  )}
                </div>
              </div>

              {/* Correction & Logging Controls */}
              <div className="space-y-3 border-t border-[#EEF3EE] pt-4">
                <h3 className="text-xs font-semibold text-[#334139]">Review, correct if needed, and log</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="scan-override" className="block text-xs text-[#4B5D53] mb-1">
                      Replace with verified catalog food (optional)
                    </label>
                    <select
                      id="scan-override"
                      value={overrideFoodId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setOverrideFoodId(id);
                        const match = foods.find((f) => f.id === id);
                        if (match) setMealName(match.name);
                        else if (prediction) setMealName(prediction.predictedFood);
                      }}
                      className="w-full rounded-lg border border-[#C5D4C5] bg-white px-3 py-2 text-xs focus:border-[#15803D] focus:outline-none"
                    >
                      <option value="">Keep visual model estimate</option>
                      {foods.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} ({f.calories} kcal / {f.servingUnit})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="scan-name" className="block text-xs text-[#4B5D53] mb-1">
                      Meal name
                    </label>
                    <input
                      id="scan-name"
                      type="text"
                      value={mealName}
                      onChange={(e) => setMealName(e.target.value)}
                      className="w-full rounded-lg border border-[#C5D4C5] px-3 py-2 text-xs focus:border-[#15803D] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="scan-slot" className="block text-xs text-[#4B5D53] mb-1">
                      Meal slot
                    </label>
                    <select
                      id="scan-slot"
                      value={mealType}
                      onChange={(e) => setMealType(e.target.value as MealType)}
                      className="w-full rounded-lg border border-[#C5D4C5] bg-white px-3 py-2 text-xs focus:border-[#15803D] focus:outline-none"
                    >
                      <option value="breakfast">Breakfast</option>
                      <option value="lunch">Lunch</option>
                      <option value="snack">Evening snack</option>
                      <option value="dinner">Dinner</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="scan-mult" className="block text-xs text-[#4B5D53] mb-1">
                      Portion multiplier
                    </label>
                    <input
                      id="scan-mult"
                      type="number"
                      min={0.25}
                      max={5}
                      step={0.25}
                      value={servingMultiplier}
                      onChange={(e) => setServingMultiplier(Math.max(0.25, Number(e.target.value) || 1))}
                      className="w-full rounded-lg border border-[#C5D4C5] px-3 py-2 text-xs tabular-nums focus:border-[#15803D] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="scan-notes" className="block text-xs text-[#4B5D53] mb-1">
                      Notes (optional)
                    </label>
                    <input
                      id="scan-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. cooked in 1 tsp oil"
                      className="w-full rounded-lg border border-[#C5D4C5] px-3 py-2 text-xs focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleLogMeal}
                  disabled={saving}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save meal to diary ({selectedDate})
                </button>

                {saveMessage && (
                  <div className="flex items-center gap-2 rounded-lg border border-[#BBDDC5] bg-[#E7F6EC] px-3.5 py-2.5 text-xs font-medium text-[#14532D]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{saveMessage}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
