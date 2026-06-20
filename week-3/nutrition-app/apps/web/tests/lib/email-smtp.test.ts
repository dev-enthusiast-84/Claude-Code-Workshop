import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendMail = vi.fn();
const createTransport = vi.fn(() => ({ sendMail }));

vi.mock("nodemailer", () => ({
  default: { createTransport },
}));

describe("email SMTP transport (mocked nodemailer)", () => {
  beforeEach(() => {
    vi.resetModules();
    sendMail.mockReset();
    createTransport.mockClear();
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.SMTP_URL;
    delete process.env.EMAIL_FROM;
  });

  it("sends via nodemailer when SMTP_URL is set (no dev fallback)", async () => {
    process.env.SMTP_URL = "smtps://user:pass@smtp.host:465";
    process.env.EMAIL_FROM = "Custom <a@b.c>";
    sendMail.mockResolvedValue({ messageId: "1" });

    const { sendVerificationEmail, devLastCode } = await import("@/lib/email");
    await sendVerificationEmail("user@example.com", "999000");

    expect(createTransport).toHaveBeenCalledWith(
      "smtps://user:pass@smtp.host:465"
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "Custom <a@b.c>",
        to: "user@example.com",
        subject: "Verify your email",
      })
    );
    // Success path returns before the dev console log fires.
    expect(console.log).not.toHaveBeenCalled();
    expect(devLastCode()).toEqual({
      email: "user@example.com",
      code: "999000",
    });
  });

  it("uses the default From when EMAIL_FROM is unset", async () => {
    process.env.SMTP_URL = "smtps://example";
    sendMail.mockResolvedValue({});
    const { sendVerificationEmail } = await import("@/lib/email");
    await sendVerificationEmail("u2@example.com", "123123");
    expect(sendMail.mock.calls[0][0].from).toContain("no-reply@nutritrack.app");
  });

  it("falls back to the dev transport when sendMail throws", async () => {
    process.env.SMTP_URL = "smtps://example";
    sendMail.mockRejectedValue(new Error("smtp down"));
    const { sendVerificationEmail } = await import("@/lib/email");
    await sendVerificationEmail("u3@example.com", "456456");
    expect(console.error).toHaveBeenCalled();
    expect(console.log).toHaveBeenCalled();
  });

  it("sendDigestEmail sends via nodemailer when SMTP_URL is set", async () => {
    process.env.SMTP_URL = "smtps://example";
    sendMail.mockResolvedValue({ messageId: "1" });
    const { sendDigestEmail } = await import("@/lib/email");
    await sendDigestEmail("d@example.com", "Your week in review", "<p>summary</p>");
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "d@example.com",
        subject: "Your week in review",
        html: "<p>summary</p>",
      })
    );
    expect(console.log).not.toHaveBeenCalled();
  });

  it("sendDigestEmail falls back to the dev log when sendMail throws", async () => {
    process.env.SMTP_URL = "smtps://example";
    sendMail.mockRejectedValue(new Error("smtp down"));
    const { sendDigestEmail } = await import("@/lib/email");
    await sendDigestEmail("e@example.com", "Daily recap", "<p>x</p>");
    expect(console.error).toHaveBeenCalled();
    expect(console.log).toHaveBeenCalled();
  });
});
