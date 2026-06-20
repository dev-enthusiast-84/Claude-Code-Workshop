import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
} from "expo-camera";
import {
  isValidBarcode,
  lookupBarcode,
  normalizeBarcode,
  nutritionItemToFood,
  roundCalories,
  type Food,
  type NutritionItem,
} from "@calorie/core";
import { Button, Card, Field } from "@/components/ui";

interface BarcodeScannerProps {
  /** Persists the looked-up item to the active day's log. */
  onAdd: (food: Food) => Promise<void> | void;
}

/** Re-arm the scanner this many ms after a scan, so one barcode fires once. */
const RESCAN_DELAY_MS = 1500;

/**
 * Barcode mode: scan a packaged food (EAN/UPC) with the camera, or type the
 * number manually, then look it up via Open Food Facts and add it to the log.
 * Available to all users. Falls back to manual entry when the camera can't be
 * used (no permission / no hardware).
 */
export function BarcodeScanner({ onAdd }: BarcodeScannerProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [manual, setManual] = useState("");
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState<string | null>(null);
  const [item, setItem] = useState<NutritionItem | null>(null);
  // Guards against a single physical barcode firing the handler repeatedly.
  const scanningRef = useRef(false);
  // Pending re-arm timer; cleared on re-arm and on unmount.
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // False after unmount; guards post-await setState in async handlers.
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function reset() {
    setItem(null);
    setError(null);
    setNotFound(null);
    setAdded(false);
  }

  async function lookup(code: string) {
    if (loading) return;
    reset();
    setLoading(true);
    try {
      const result = await lookupBarcode(code);
      if (!isMountedRef.current) return;
      if (result) {
        setItem(result);
      } else {
        setNotFound(`No product found for that barcode (${normalizeBarcode(code)}).`);
      }
    } catch (e) {
      if (!isMountedRef.current) return;
      setError((e as Error).message || "Barcode lookup failed. Please try again.");
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }

  function handleScanned(result: BarcodeScanningResult) {
    if (scanningRef.current || loading) return;
    scanningRef.current = true;
    void lookup(result.data);
    // Re-arm after a delay so a held-up barcode doesn't re-trigger.
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      scanningRef.current = false;
    }, RESCAN_DELAY_MS);
  }

  function lookupManual() {
    const code = normalizeBarcode(manual);
    if (!isValidBarcode(code)) {
      setError("Enter a valid 8–14 digit barcode.");
      return;
    }
    void lookup(code);
  }

  async function add() {
    if (adding || !item) return;
    setAdding(true);
    setError(null);
    try {
      await onAdd(nutritionItemToFood(item));
      if (!isMountedRef.current) return;
      setAdded(true);
    } catch (e) {
      if (!isMountedRef.current) return;
      setError((e as Error).message || "Could not add the item.");
    } finally {
      if (isMountedRef.current) setAdding(false);
    }
  }

  const manualValid = isValidBarcode(normalizeBarcode(manual));
  const cameraReady = permission?.granted ?? false;

  return (
    <View className="gap-3 px-gutter">
      {!cameraReady ? (
        <Card className="gap-3">
          <Text className="text-body font-semibold text-content">
            Scan a barcode
          </Text>
          <Text className="text-caption text-content-muted">
            Allow camera access to scan packaged foods, or type the barcode
            number below.
          </Text>
          {permission && !permission.granted ? (
            <Button
              label="Grant camera access"
              variant="secondary"
              onPress={requestPermission}
              accessibilityLabel="Grant camera access for barcode scanning"
            />
          ) : null}
        </Card>
      ) : (
        <View
          className="h-64 w-full overflow-hidden rounded-card border border-line bg-surface-subtle"
          accessibilityLabel="Barcode camera viewfinder"
        >
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            barcodeScannerSettings={{
              barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e"],
            }}
            onBarcodeScanned={loading ? undefined : handleScanned}
          />
        </View>
      )}

      <View className="gap-2">
        <Field
          value={manual}
          onChangeText={setManual}
          placeholder="Or enter a barcode number"
          keyboardType="number-pad"
          label="Manual entry"
          accessibilityLabel="Enter a barcode number manually"
        />
        <Button
          label="Look up"
          size="lg"
          loading={loading}
          disabled={loading || !manualValid}
          onPress={lookupManual}
          accessibilityLabel="Look up the entered barcode"
        />
      </View>

      {error ? (
        <Text className="text-body text-danger-ink" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}

      {notFound ? (
        <Text
          className="text-body text-content-secondary"
          accessibilityRole="alert"
        >
          {notFound}
        </Text>
      ) : null}

      {item ? (
        <Card className="gap-3">
          <View>
            <Text className="text-body font-semibold text-content">
              {item.name}
            </Text>
            <Text className="mt-0.5 text-caption text-content-muted">
              {item.servingSize} · {roundCalories(item.calories)} kcal
            </Text>
          </View>
          <View className="flex-row gap-4">
            <Text className="text-caption text-content-secondary">
              P {Math.round(item.protein)}g
            </Text>
            <Text className="text-caption text-content-secondary">
              C {Math.round(item.carbs)}g
            </Text>
            <Text className="text-caption text-content-secondary">
              F {Math.round(item.fat)}g
            </Text>
          </View>
          <Button
            label={added ? "Added ✓" : "Add to log"}
            size="lg"
            loading={adding}
            disabled={added}
            variant={added ? "secondary" : "primary"}
            onPress={add}
            accessibilityLabel={`Add ${item.name} to log`}
          />
        </Card>
      ) : null}
    </View>
  );
}
