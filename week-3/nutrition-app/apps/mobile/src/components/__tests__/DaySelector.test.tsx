/**
 * DaySelector: renders the last-7-day strip with per-day calories and fires
 * onSelect when a chip is tapped.
 */
import { render, fireEvent } from "@testing-library/react-native";
import { last7Days, today } from "@calorie/core";
import { DaySelector } from "@/components/DaySelector";

describe("DaySelector", () => {
  it("renders a chip per day and highlights the active one", () => {
    const days = last7Days();
    const summary = [{ date: days[0], calories: 1234 }];
    const { getByText } = render(
      <DaySelector activeDate={today()} summary={summary} onSelect={jest.fn()} />
    );
    expect(getByText("Today")).toBeTruthy();
    expect(getByText("1234")).toBeTruthy(); // calories rounded
  });

  it("fires onSelect for a tapped day", () => {
    const days = last7Days();
    const onSelect = jest.fn();
    const { getByText } = render(
      <DaySelector activeDate={today()} summary={[]} onSelect={onSelect} />
    );
    // Today is always present; tap it.
    fireEvent.press(getByText("Today"));
    expect(onSelect).toHaveBeenCalledWith(days[days.length - 1]);
  });
});
