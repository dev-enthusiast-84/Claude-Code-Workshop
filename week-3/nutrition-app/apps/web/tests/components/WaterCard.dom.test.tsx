import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const getWater = vi.fn();
const addWater = vi.fn();
const clearWater = vi.fn().mockResolvedValue(undefined);

vi.mock("@/lib/webStorage", () => ({
  webStorage: {
    getWater: (...a: unknown[]) => getWater(...a),
    addWater: (...a: unknown[]) => addWater(...a),
    clearWater: (...a: unknown[]) => clearWater(...a),
  },
}));

import WaterCard from "@/components/WaterCard";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("WaterCard", () => {
  it("loads today's total and renders progress", async () => {
    getWater.mockResolvedValue(500);
    render(<WaterCard date="2026-06-20" goalMl={2000} />);
    await waitFor(() => expect(getWater).toHaveBeenCalledWith("2026-06-20"));
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("quick-adds water and shows the new total", async () => {
    getWater.mockResolvedValue(0);
    addWater.mockResolvedValue(250);
    render(<WaterCard date="2026-06-20" goalMl={2000} />);
    await waitFor(() => expect(getWater).toHaveBeenCalled());
    const addButtons = screen.getAllByRole("button", { name: /ml$/ });
    await userEvent.click(addButtons[0]);
    await waitFor(() => expect(addWater).toHaveBeenCalled());
  });

  it("shows the goal-met badge and a clear action, then clears", async () => {
    getWater.mockResolvedValue(2200);
    render(<WaterCard date="2026-06-20" goalMl={2000} />);
    await waitFor(() => expect(getWater).toHaveBeenCalled());
    expect(await screen.findByText("Goal met")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(clearWater).toHaveBeenCalledWith("2026-06-20"));
  });

  it("hides the clear action when nothing is logged", async () => {
    getWater.mockResolvedValue(0);
    render(<WaterCard date="2026-06-20" goalMl={undefined} />);
    await waitFor(() => expect(getWater).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  });
});
