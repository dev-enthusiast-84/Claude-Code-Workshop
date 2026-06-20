/**
 * PhotoLookup: pick a photo (image-picker mocked), analyze via Gemini (mocked),
 * toggle item selection, and add the selected items. Covers permission denial,
 * cancel, analyze success, and the add flow.
 */
import { render, fireEvent, waitFor, act } from "@testing-library/react-native";
import * as ImagePicker from "expo-image-picker";
import { PhotoLookup } from "@/components/PhotoLookup";

const mockAnalyze = jest.fn();
jest.mock("@calorie/core", () => ({
  ...jest.requireActual("@calorie/core"),
  lookupNutritionByImage: (...a: unknown[]) => mockAnalyze(...a),
}));

const pickedAsset = {
  canceled: false,
  assets: [{ uri: "file://x.jpg", base64: "BASE64DATA" }],
};

beforeEach(() => {
  jest.clearAllMocks();
  (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({
    granted: true,
  });
  (ImagePicker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValue({
    granted: true,
  });
});

describe("PhotoLookup", () => {
  it("shows a permission error when the library is denied", async () => {
    (
      ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock
    ).mockResolvedValue({ granted: false });
    const { getByText } = render(<PhotoLookup onAdd={jest.fn()} />);
    await act(async () => {
      fireEvent.press(getByText("Choose photo"));
    });
    await waitFor(() =>
      expect(
        getByText("Photo library permission is required to pick a photo.")
      ).toBeTruthy()
    );
  });

  it("shows a permission error when the camera is denied", async () => {
    (ImagePicker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: false,
    });
    const { getByText } = render(<PhotoLookup onAdd={jest.fn()} />);
    await act(async () => {
      fireEvent.press(getByText("Take photo"));
    });
    await waitFor(() =>
      expect(
        getByText("Camera permission is required to take a photo.")
      ).toBeTruthy()
    );
  });

  it("surfaces an analyze error", async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue(
      pickedAsset
    );
    mockAnalyze.mockRejectedValue(new Error("vision down"));
    const { getByText } = render(<PhotoLookup onAdd={jest.fn()} />);
    await act(async () => {
      fireEvent.press(getByText("Choose photo"));
    });
    await act(async () => {
      fireEvent.press(getByText("Analyze"));
    });
    await waitFor(() => expect(getByText("vision down")).toBeTruthy());
  });

  it("does nothing when the picker is canceled", async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
      canceled: true,
      assets: null,
    });
    const { getByText, queryByLabelText } = render(
      <PhotoLookup onAdd={jest.fn()} />
    );
    await act(async () => {
      fireEvent.press(getByText("Choose photo"));
    });
    expect(queryByLabelText("Selected meal photo")).toBeNull();
  });

  it("picks, analyzes, toggles, and adds selected items", async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue(
      pickedAsset
    );
    mockAnalyze.mockResolvedValue({
      note: "best guess",
      items: [
        {
          name: "Pizza",
          servingSize: "1 slice",
          baseGrams: 120,
          calories: 285,
          protein: 12,
          carbs: 36,
          fat: 10,
        },
        {
          name: "Salad",
          servingSize: "1 bowl",
          baseGrams: 150,
          calories: 90,
          protein: 3,
          carbs: 10,
          fat: 4,
        },
      ],
    });
    const onAdd = jest.fn().mockResolvedValue(undefined);
    const { getByText, getByLabelText } = render(<PhotoLookup onAdd={onAdd} />);

    await act(async () => {
      fireEvent.press(getByText("Choose photo"));
    });
    await waitFor(() => expect(getByLabelText("Selected meal photo")).toBeTruthy());

    await act(async () => {
      fireEvent.press(getByText("Analyze"));
    });
    await waitFor(() => expect(getByText("Pizza")).toBeTruthy());
    expect(getByText("best guess")).toBeTruthy();

    // Deselect Salad, leaving Pizza selected (1 item).
    fireEvent.press(getByLabelText("Salad"));
    await act(async () => {
      fireEvent.press(getByLabelText("Add 1 selected items to log"));
    });
    expect(onAdd).toHaveBeenCalledTimes(1);
  });
});
