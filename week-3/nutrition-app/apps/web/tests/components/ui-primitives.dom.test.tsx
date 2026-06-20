import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Badge } from "@/components/ui/Badge";
import { Input, Textarea } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/EmptyState";
import { LockOverlay } from "@/components/ui/LockOverlay";
import { MacroPills } from "@/components/ui/MacroPills";
import {
  Skeleton,
  FoodCardSkeleton,
  FoodListSkeleton,
} from "@/components/ui/Skeleton";
import { ToastProvider, useToast } from "@/components/ui/Toast";
import Spinner from "@/components/Spinner";
import * as icons from "@/components/ui/icons";

afterEach(cleanup);

describe("Badge", () => {
  it("renders default neutral tone and applies tone class", () => {
    const { rerender } = render(<Badge>hello</Badge>);
    expect(screen.getByText("hello")).toBeInTheDocument();
    rerender(<Badge tone="brand">b</Badge>);
    expect(screen.getByText("b").className).toContain("text-brand-fg");
  });

  it("supports all tones", () => {
    for (const tone of [
      "brand",
      "info",
      "neutral",
      "danger",
      "success",
      "warning",
    ] as const) {
      cleanup();
      render(<Badge tone={tone}>{tone}</Badge>);
      expect(screen.getByText(tone)).toBeInTheDocument();
    }
  });
});

describe("Input / Textarea", () => {
  it("renders a plain input", async () => {
    const onChange = vi.fn();
    render(<Input placeholder="name" onChange={onChange} />);
    await userEvent.type(screen.getByPlaceholderText("name"), "x");
    expect(onChange).toHaveBeenCalled();
  });

  it("renders with a leading icon and invalid state", () => {
    render(
      <Input
        placeholder="search"
        leading={<icons.SearchIcon />}
        invalid
      />
    );
    const el = screen.getByPlaceholderText("search");
    expect(el.className).toContain("border-danger");
    expect(el.className).toContain("pl-10");
  });

  it("renders a textarea, including invalid", () => {
    render(<Textarea placeholder="desc" invalid />);
    expect(screen.getByPlaceholderText("desc").className).toContain(
      "border-danger"
    );
  });
});

describe("EmptyState", () => {
  it("renders title only", () => {
    render(<EmptyState title="Empty" />);
    expect(screen.getByText("Empty")).toBeInTheDocument();
  });

  it("renders icon, description and action", () => {
    render(
      <EmptyState
        title="Empty"
        icon={<icons.SearchIcon />}
        description="nothing here"
        action={<button>do</button>}
      />
    );
    expect(screen.getByText("nothing here")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "do" })).toBeInTheDocument();
  });
});

describe("LockOverlay", () => {
  it("renders children directly when unlocked", () => {
    render(
      <LockOverlay locked={false}>
        <p>secret</p>
      </LockOverlay>
    );
    expect(screen.getByText("secret")).toBeInTheDocument();
    expect(screen.queryByText("A premium feature")).toBeNull();
  });

  it("renders the overlay and fires onUpgrade when locked", async () => {
    const onUpgrade = vi.fn();
    render(
      <LockOverlay
        locked
        description="upgrade pls"
        ctaLabel="Join"
        onUpgrade={onUpgrade}
      >
        <p>secret</p>
      </LockOverlay>
    );
    expect(screen.getByText("A premium feature")).toBeInTheDocument();
    expect(screen.getByText("upgrade pls")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Join/ }));
    expect(onUpgrade).toHaveBeenCalledOnce();
  });

  it("renders locked with no description and no upgrade button", () => {
    render(
      <LockOverlay locked title="Locked">
        <p>x</p>
      </LockOverlay>
    );
    expect(screen.getByText("Locked")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("MacroPills", () => {
  it("renders rounded macros", () => {
    const { container } = render(
      <MacroPills calories={123.4} protein={10.6} carbs={20.2} fat={5.9} />
    );
    expect(screen.getByText(/123 kcal/)).toBeInTheDocument();
    const text = container.textContent?.replace(/\s+/g, " ") ?? "";
    expect(text).toContain("P 10.6g");
    expect(text).toContain("C 20.2g");
    expect(text).toContain("F 5.9g");
  });
});

describe("Skeleton family", () => {
  it("renders skeletons", () => {
    const { container } = render(
      <div>
        <Skeleton className="h-2" />
        <FoodCardSkeleton />
        <FoodListSkeleton count={2} />
      </div>
    );
    expect(container.querySelectorAll(".skeleton").length).toBeGreaterThan(0);
  });

  it("FoodListSkeleton uses default count", () => {
    const { container } = render(<FoodListSkeleton />);
    expect(container.querySelectorAll(".skeleton").length).toBeGreaterThan(10);
  });
});

describe("Spinner", () => {
  it("renders default and custom label", () => {
    const { rerender } = render(<Spinner />);
    expect(screen.getByText("Looking up nutrition...")).toBeInTheDocument();
    rerender(<Spinner label="Custom" />);
    expect(screen.getByText("Custom")).toBeInTheDocument();
  });
});

describe("Toast", () => {
  function Trigger({ tone }: { tone?: "success" | "error" | "info" }) {
    const { notify } = useToast();
    return <button onClick={() => notify("hi", tone)}>fire</button>;
  }

  it("useToast outside provider is a no-op", async () => {
    render(<Trigger />);
    await userEvent.click(screen.getByText("fire"));
    expect(screen.queryByText("hi")).toBeNull();
  });

  it("shows toasts of each tone and dismisses on click", async () => {
    for (const tone of ["success", "error", "info"] as const) {
      cleanup();
      render(
        <ToastProvider>
          <Trigger tone={tone} />
        </ToastProvider>
      );
      await userEvent.click(screen.getByText("fire"));
      expect(screen.getByText("hi")).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole("button", { name: "Dismiss notification" })
      );
      expect(screen.queryByText("hi")).toBeNull();
    }
  });

  it("auto-dismisses after the timeout", async () => {
    vi.useFakeTimers();
    try {
      render(
        <ToastProvider>
          <Trigger />
        </ToastProvider>
      );
      const btn = screen.getByText("fire");
      act(() => {
        btn.click();
      });
      expect(screen.getByText("hi")).toBeInTheDocument();
      act(() => {
        vi.advanceTimersByTime(3300);
      });
      expect(screen.queryByText("hi")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("icons", () => {
  it("renders every exported icon", () => {
    const entries = Object.entries(icons).filter(
      ([, v]) => typeof v === "function"
    ) as [string, (p: object) => JSX.Element][];
    expect(entries.length).toBeGreaterThan(10);
    for (const [, Comp] of entries) {
      const { container } = render(<Comp className="h-4 w-4" />);
      expect(container.querySelector("svg")).toBeTruthy();
    }
  });
});
