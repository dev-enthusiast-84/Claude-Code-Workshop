import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { devLastCode, sendDigestEmail, sendVerificationEmail } from "@/lib/email";

describe("email dev transport", () => {
  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.SMTP_URL;
  });

  it("records the last code and logs it to the console", async () => {
    await sendVerificationEmail("a@example.com", "654321");
    expect(devLastCode()).toEqual({ email: "a@example.com", code: "654321" });
    expect(console.log).toHaveBeenCalled();
  });

  it("still falls through to the dev transport when SMTP_URL is set", async () => {
    process.env.SMTP_URL = "smtp://example";
    await sendVerificationEmail("b@example.com", "111111");
    expect(devLastCode()).toEqual({ email: "b@example.com", code: "111111" });
  });

  it("sendDigestEmail logs to the console in dev (no SMTP_URL)", async () => {
    await sendDigestEmail("c@example.com", "Daily recap", "<p>hi</p>");
    expect(console.log).toHaveBeenCalled();
  });
});
