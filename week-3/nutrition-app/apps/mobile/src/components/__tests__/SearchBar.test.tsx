/**
 * SearchBar: debounces upward changes, clears immediately, and syncs to an
 * externally reset value.
 */
import { render, fireEvent, act } from "@testing-library/react-native";
import { SearchBar } from "@/components/SearchBar";

jest.useFakeTimers();

describe("SearchBar", () => {
  it("debounces onChangeText", () => {
    const onChangeText = jest.fn();
    const { getByLabelText } = render(
      <SearchBar value="" onChangeText={onChangeText} debounceMs={200} />
    );
    fireEvent.changeText(getByLabelText("Search foods"), "ch");
    expect(onChangeText).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(200));
    expect(onChangeText).toHaveBeenCalledWith("ch");
  });

  it("shows a clear button once text exists and clears instantly", () => {
    const onChangeText = jest.fn();
    const { getByLabelText, queryByLabelText } = render(
      <SearchBar value="" onChangeText={onChangeText} />
    );
    expect(queryByLabelText("Clear search")).toBeNull();
    fireEvent.changeText(getByLabelText("Search foods"), "abc");
    fireEvent.press(getByLabelText("Clear search"));
    expect(onChangeText).toHaveBeenLastCalledWith("");
  });

  it("syncs local text when the parent value changes", () => {
    const { getByLabelText, rerender } = render(
      <SearchBar value="one" onChangeText={() => {}} />
    );
    rerender(<SearchBar value="two" onChangeText={() => {}} />);
    expect(getByLabelText("Search foods").props.value).toBe("two");
  });
});
