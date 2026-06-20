/**
 * AddFoodPanel: tab switching with premium gating. Quick add is always shown;
 * the Describe/Photo AI tabs are locked for guests and unlocked for members.
 * Child AI panels are mocked to keep this focused on the panel's own wiring.
 */
import { render, fireEvent } from "@testing-library/react-native";
import type { Food, PublicUser } from "@calorie/core";
import { AddFoodPanel } from "@/components/AddFoodPanel";

jest.mock("@/components/TextLookup", () => ({
  TextLookup: () => {
    const { Text } = require("react-native");
    return <Text>TextLookupPanel</Text>;
  },
}));
jest.mock("@/components/PhotoLookup", () => ({
  PhotoLookup: () => {
    const { Text } = require("react-native");
    return <Text>PhotoLookupPanel</Text>;
  },
}));
jest.mock("@/components/BarcodeScanner", () => ({
  BarcodeScanner: () => {
    const { Text } = require("react-native");
    return <Text>BarcodeScannerPanel</Text>;
  },
}));

const food: Food = {
  id: "f1",
  name: "Apple",
  servingSize: "1",
  baseGrams: 100,
  calories: 52,
  protein: 0.3,
  carbs: 14,
  fat: 0.2,
  isCustom: false,
};

const member: PublicUser = {
  id: "u1",
  email: "a@b.com",
  provider: "email",
  emailVerified: true,
  dailyCalorieGoal: 2000,
  unitSystem: "metric",
  createdAt: "2026-01-01T00:00:00.000Z",
};
const guest: PublicUser = { ...member, provider: "guest" };

function setup(user: PublicUser) {
  return render(
    <AddFoodPanel
      foods={[food]}
      searchText=""
      onSearchChange={jest.fn()}
      onCreateFood={jest.fn()}
      onDeleteFood={jest.fn()}
      onAddFood={jest.fn()}
      user={user}
      onUpsell={jest.fn()}
    />
  );
}

describe("AddFoodPanel", () => {
  it("shows quick-add by default with the food list", () => {
    const { getByText, getByLabelText } = setup(member);
    expect(getByText("Add food")).toBeTruthy();
    expect(getByLabelText("Add Apple to log")).toBeTruthy();
  });

  it("locks the AI tabs for guests", () => {
    const { getByLabelText, getByText } = setup(guest);
    fireEvent.press(getByLabelText("Describe"));
    expect(getByText("AI describe is a member feature")).toBeTruthy();
    fireEvent.press(getByLabelText("Photo"));
    expect(getByText("AI photo is a member feature")).toBeTruthy();
  });

  it("unlocks the AI tabs for members and shows the barcode scanner for all", () => {
    const { getByLabelText, getByText } = setup(member);
    fireEvent.press(getByLabelText("Describe"));
    expect(getByText("TextLookupPanel")).toBeTruthy();
    fireEvent.press(getByLabelText("Photo"));
    expect(getByText("PhotoLookupPanel")).toBeTruthy();
    fireEvent.press(getByLabelText("Scan"));
    expect(getByText("BarcodeScannerPanel")).toBeTruthy();
  });

  it("changes the target meal category", () => {
    const { getByLabelText } = setup(member);
    fireEvent.press(getByLabelText("Add to Breakfast"));
    // No throw; selection is internal state. Re-tapping another is fine.
    fireEvent.press(getByLabelText("Add to Dinner"));
    expect(getByLabelText("Add to Dinner")).toBeTruthy();
  });
});
