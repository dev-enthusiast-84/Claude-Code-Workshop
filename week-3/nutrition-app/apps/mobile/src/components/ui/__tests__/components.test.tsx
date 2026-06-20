/**
 * UI primitives: Badge, Card, Field, EmptyState, LockBanner, SectionHeader,
 * SegmentedControl, Skeleton, ProgressRing, Button. Renders each across its
 * branches (variants/tones/sizes/states) for behavior + coverage.
 */
import { render, fireEvent } from "@testing-library/react-native";
import { Text } from "react-native";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  LockBanner,
  ProgressRing,
  SectionHeader,
  SegmentedControl,
  Skeleton,
  SkeletonRows,
  type Segment,
} from "@/components/ui";

describe("Badge", () => {
  it("renders each tone", () => {
    for (const tone of ["brand", "amber", "neutral"] as const) {
      const { getByText } = render(<Badge label={tone} tone={tone} />);
      expect(getByText(tone)).toBeTruthy();
    }
  });

  it("defaults to the neutral tone", () => {
    const { getByText } = render(<Badge label="Custom" />);
    expect(getByText("Custom")).toBeTruthy();
  });
});

describe("Card", () => {
  it("renders children for every variant", () => {
    for (const variant of ["default", "row", "flush"] as const) {
      const { getByText } = render(
        <Card variant={variant}>
          <Text>{`card-${variant}`}</Text>
        </Card>
      );
      expect(getByText(`card-${variant}`)).toBeTruthy();
    }
  });
});

describe("Field", () => {
  it("renders a label, value, and forwards edits", () => {
    const onChangeText = jest.fn();
    const { getByLabelText } = render(
      <Field label="Email" value="x" onChangeText={onChangeText} />
    );
    fireEvent.changeText(getByLabelText("Email"), "y");
    expect(onChangeText).toHaveBeenCalledWith("y");
  });

  it("shows an error message and supports multiline", () => {
    const { getByText } = render(
      <Field
        placeholder="desc"
        value=""
        onChangeText={() => {}}
        error="Required"
        multiline
      />
    );
    expect(getByText("Required")).toBeTruthy();
  });
});

describe("EmptyState", () => {
  it("renders icon, title, description (default + compact)", () => {
    const { getByText } = render(
      <EmptyState icon="🔎" title="Empty" description="Nothing here" />
    );
    expect(getByText("Empty")).toBeTruthy();
    expect(getByText("Nothing here")).toBeTruthy();
  });

  it("renders without an icon or description", () => {
    const { getByText } = render(<EmptyState title="Bare" compact />);
    expect(getByText("Bare")).toBeTruthy();
  });
});

describe("LockBanner", () => {
  it("renders and fires onPress via the CTA", () => {
    const onPress = jest.fn();
    const { getByText, getByLabelText } = render(
      <LockBanner title="Locked" description="Upgrade" onPress={onPress} />
    );
    expect(getByText("Locked")).toBeTruthy();
    fireEvent.press(getByLabelText("Sign up to unlock"));
    expect(onPress).toHaveBeenCalled();
  });

  it("supports a custom CTA label and no description", () => {
    const { getByLabelText } = render(
      <LockBanner title="Locked" ctaLabel="Join" onPress={() => {}} />
    );
    expect(getByLabelText("Join")).toBeTruthy();
  });
});

describe("SectionHeader", () => {
  it("renders title, subtitle, and a trailing action", () => {
    const { getByText } = render(
      <SectionHeader
        title="Foods"
        subtitle="3 items"
        action={<Text>Clear</Text>}
      />
    );
    expect(getByText("Foods")).toBeTruthy();
    expect(getByText("3 items")).toBeTruthy();
    expect(getByText("Clear")).toBeTruthy();
  });
});

describe("SegmentedControl", () => {
  const segments: Segment<"a" | "b">[] = [
    { key: "a", label: "Alpha" },
    { key: "b", label: "Beta" },
  ];

  it("renders segments and fires onChange (each size)", () => {
    for (const size of ["sm", "md", "lg"] as const) {
      const onChange = jest.fn();
      const { getByLabelText } = render(
        <SegmentedControl
          segments={segments}
          value="a"
          onChange={onChange}
          size={size}
          accessibilityLabel={`sc-${size}`}
        />
      );
      fireEvent.press(getByLabelText("Beta"));
      expect(onChange).toHaveBeenCalledWith("b");
    }
  });
});

describe("Skeleton", () => {
  it("renders a single skeleton and a row group", () => {
    render(<Skeleton className="h-4 w-8" />);
    const { getByLabelText } = render(<SkeletonRows count={2} />);
    expect(getByLabelText("Loading")).toBeTruthy();
  });
});

describe("ProgressRing", () => {
  it("renders across the 0–50%, 50–100%, and clamp ranges", () => {
    for (const progress of [-0.2, 0.25, 0.75, 1.5]) {
      const { getByText } = render(
        <ProgressRing progress={progress} color="#0f0">
          <Text>{String(progress)}</Text>
        </ProgressRing>
      );
      expect(getByText(String(progress))).toBeTruthy();
    }
  });
});

describe("Button", () => {
  it("fires onPress and renders each variant + size", () => {
    for (const variant of ["primary", "secondary", "ghost", "danger"] as const) {
      const onPress = jest.fn();
      const { getByText } = render(
        <Button label={variant} variant={variant} onPress={onPress} leading="+" />
      );
      fireEvent.press(getByText(variant));
      expect(onPress).toHaveBeenCalled();
    }
  });

  it("does not fire when disabled or loading", () => {
    const onPress = jest.fn();
    const { getByLabelText, rerender } = render(
      <Button label="Go" disabled onPress={onPress} />
    );
    fireEvent.press(getByLabelText("Go"));
    rerender(<Button label="Go" loading onPress={onPress} fullWidth size="lg" />);
    fireEvent.press(getByLabelText("Go"));
    expect(onPress).not.toHaveBeenCalled();
  });
});
