/**
 * WaterCard: loads the day's total, quick-adds via nativeStorage (using the
 * returned running total), and clears. Hydration storage methods are mocked.
 */
import { render, fireEvent, waitFor, act } from "@testing-library/react-native";
import { WaterCard } from "@/components/WaterCard";

const mockGetWater = jest.fn();
const mockAddWater = jest.fn();
const mockClearWater = jest.fn();
jest.mock("@/lib/nativeStorage", () => ({
  nativeStorage: {
    getWater: (d: string) => mockGetWater(d),
    addWater: (d: string, ml: number) => mockAddWater(d, ml),
    clearWater: (d: string) => mockClearWater(d),
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockGetWater.mockResolvedValue(0);
  mockAddWater.mockResolvedValue(250);
  mockClearWater.mockResolvedValue(undefined);
});

describe("WaterCard", () => {
  it("loads the initial total and renders the goal", async () => {
    mockGetWater.mockResolvedValue(500);
    const { getByText } = render(<WaterCard date="2026-06-20" waterGoalMl={2000} />);
    await waitFor(() => expect(mockGetWater).toHaveBeenCalledWith("2026-06-20"));
    expect(getByText(/2(\.0)? L|2000 ml/)).toBeTruthy();
  });

  it("quick-adds water and shows the running total + clear", async () => {
    mockGetWater.mockResolvedValue(0);
    mockAddWater.mockResolvedValue(250);
    const { getByText, getByLabelText } = render(
      <WaterCard date="2026-06-20" />
    );
    await waitFor(() => expect(mockGetWater).toHaveBeenCalled());

    await act(async () => {
      fireEvent.press(getByText("+250 ml"));
    });
    expect(mockAddWater).toHaveBeenCalledWith("2026-06-20", 250);

    // Clear appears once total > 0.
    await waitFor(() =>
      expect(getByLabelText("Clear water for this day")).toBeTruthy()
    );
    await act(async () => {
      fireEvent.press(getByLabelText("Clear water for this day"));
    });
    expect(mockClearWater).toHaveBeenCalledWith("2026-06-20");
  });

  it("falls back to refresh when addWater returns no number", async () => {
    mockGetWater.mockResolvedValue(0);
    mockAddWater.mockResolvedValue(undefined);
    const { getByText } = render(<WaterCard date="2026-06-20" />);
    await waitFor(() => expect(mockGetWater).toHaveBeenCalledTimes(1));
    await act(async () => {
      fireEvent.press(getByText("+500 ml"));
    });
    // After a non-number return, the component re-reads via getWater.
    expect(mockGetWater).toHaveBeenCalledTimes(2);
  });
});
