import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Tabs, type TabItem } from "@/components/ui/Tabs";

afterEach(cleanup);

const items: TabItem<"a" | "b" | "c">[] = [
  { key: "a", label: "Alpha" },
  { key: "b", label: "Beta" },
  { key: "c", label: "Gamma" },
];

describe("Tabs", () => {
  it("renders a tablist with the active tab selected", () => {
    render(<Tabs aria-label="Test" items={items} value="b" onChange={() => {}} />);
    expect(screen.getByRole("tablist", { name: "Test" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Beta" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(screen.getByRole("tab", { name: "Alpha" })).toHaveAttribute(
      "aria-selected",
      "false"
    );
  });

  it("calls onChange when a tab is clicked", async () => {
    const onChange = vi.fn();
    render(<Tabs aria-label="Test" items={items} value="a" onChange={onChange} />);
    await userEvent.click(screen.getByRole("tab", { name: "Gamma" }));
    expect(onChange).toHaveBeenCalledWith("c");
  });

  it("supports arrow-key navigation (roving tabindex)", async () => {
    const onChange = vi.fn();
    render(<Tabs aria-label="Test" items={items} value="a" onChange={onChange} />);
    const first = screen.getByRole("tab", { name: "Alpha" });
    first.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("wraps to the last tab with ArrowLeft from the first", async () => {
    const onChange = vi.fn();
    render(<Tabs aria-label="Test" items={items} value="a" onChange={onChange} />);
    screen.getByRole("tab", { name: "Alpha" }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(onChange).toHaveBeenCalledWith("c");
  });

  it("supports ArrowDown / ArrowUp like right / left", async () => {
    const onChange = vi.fn();
    render(<Tabs aria-label="Test" items={items} value="b" onChange={onChange} />);
    const second = screen.getByRole("tab", { name: "Beta" });
    second.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(onChange).toHaveBeenLastCalledWith("c");
    // Focus moved to the third tab; ArrowUp from there returns to the second.
    await userEvent.keyboard("{ArrowUp}");
    expect(onChange).toHaveBeenLastCalledWith("b");
  });

  it("jumps to first/last with Home/End", async () => {
    const onChange = vi.fn();
    render(<Tabs aria-label="Test" items={items} value="b" onChange={onChange} />);
    screen.getByRole("tab", { name: "Beta" }).focus();
    await userEvent.keyboard("{End}");
    expect(onChange).toHaveBeenLastCalledWith("c");
    await userEvent.keyboard("{Home}");
    expect(onChange).toHaveBeenLastCalledWith("a");
  });

  it("ignores unrelated keys", async () => {
    const onChange = vi.fn();
    render(<Tabs aria-label="Test" items={items} value="a" onChange={onChange} />);
    screen.getByRole("tab", { name: "Alpha" }).focus();
    await userEvent.keyboard("x");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("renders tab icons when provided", () => {
    render(
      <Tabs
        aria-label="Icons"
        size="sm"
        items={[{ key: "a", label: "Alpha", icon: <svg data-testid="ic" /> }]}
        value="a"
        onChange={() => {}}
      />
    );
    expect(screen.getByTestId("ic")).toBeInTheDocument();
  });
});
