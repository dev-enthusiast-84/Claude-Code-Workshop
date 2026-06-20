/**
 * HistoryChart: renders 7 bars (one per day of last7Days), colors them vs the
 * goal, and shows calorie readouts for days with data.
 */
import { render } from "@testing-library/react-native";
import { last7Days, goalColorToken, goalStatus } from "@calorie/core";
import { HistoryChart } from "@/components/HistoryChart";
import { statusColor as tokenStatusColor } from "@/components/ui";

describe("HistoryChart", () => {
  const days = last7Days();
  const goal = 2000;

  it("renders one bar per day in the last 7 days", () => {
    const { getByTestId } = render(<HistoryChart summary={[]} goal={goal} />);
    for (const d of days) {
      expect(getByTestId(`history-bar-${d}`)).toBeTruthy();
    }
  });

  it("colors a busy day red (over goal) and a light day green (under)", () => {
    const over = days[0];
    const under = days[6];
    const { getByTestId } = render(
      <HistoryChart
        summary={[
          { date: over, calories: 3200 }, // > 105% of 2000 -> over -> danger
          { date: under, calories: 1000 }, // < 85% -> under -> success
        ]}
        goal={goal}
      />
    );

    const overBar = getByTestId(`history-bar-${over}`);
    const underBar = getByTestId(`history-bar-${under}`);

    const flatten = (s: unknown) =>
      Array.isArray(s) ? Object.assign({}, ...s) : s;
    expect(flatten(overBar.props.style).backgroundColor).toBe(
      tokenStatusColor[goalColorToken(goalStatus(3200, goal))]
    );
    expect(flatten(underBar.props.style).backgroundColor).toBe(
      tokenStatusColor[goalColorToken(goalStatus(1000, goal))]
    );
  });

  it("shows the goal label", () => {
    const { getByText } = render(<HistoryChart summary={[]} goal={1800} />);
    expect(getByText("Goal 1800 kcal")).toBeTruthy();
  });
});
