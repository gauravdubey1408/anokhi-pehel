import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import JoinAsMentor from "./JoinAsMentor";
import ConnectWithUs from "./ConnectWithUs";
import { apiGet, apiPost } from "../../Service/apiClient";
import resizeImage from "../../utils/resizeImage";

vi.mock("../../Service/apiClient", () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  getErrorMessage: (error) => error.response?.data?.message || "Request failed",
}));
vi.mock("../../components/Home/HomePageLayout", () => ({
  default: ({ children }) => <div>{children}</div>,
}));
vi.mock("../../utils/resizeImage", () => ({
  default: vi.fn(),
}));

describe("public mentor and contact forms", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resizeImage.mockReset();
  });

  it("submits a mentor application and shows the review confirmation", async () => {
    apiGet.mockResolvedValue({ data: [{ key: "isAcceptingResponse", value: true }] });
    apiPost.mockResolvedValue({ data: { message: "Application submitted.", applicationId: "AP-2026-ABC123", emailSent: true } });
    render(<MemoryRouter><JoinAsMentor /></MemoryRouter>);

    await screen.findByLabelText("Name");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Applicant" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "applicant@example.com" } });
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "1234567890" } });
    fireEvent.change(screen.getByLabelText("Registration number"), { target: { value: "ABC123" } });
    fireEvent.change(screen.getByLabelText("Branch"), { target: { value: "Computer Science and Engineering" } });
    fireEvent.change(screen.getByLabelText(/Password/), { target: { value: "Strong123!" } });

    const file = new File(["dummy"], "profile.png", { type: "image/png" });
    const resizedFile = new File(["resized"], "profile.png", { type: "image/jpeg" });
    let resolveResize;
    resizeImage.mockReturnValue(new Promise((resolve) => {
      resolveResize = resolve;
    }));
    const photoInput = screen.getByLabelText(/Profile Photo/);
    fireEvent.change(photoInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(resizeImage).toHaveBeenCalledWith(file);
    });

    await act(async () => {
      resolveResize(resizedFile);
    });

    expect(await screen.findByText(/Uploaded image size:/)).toHaveTextContent("0.01 KB");

    fireEvent.submit(screen.getByRole("button", { name: "Submit application" }).closest("form"));

    await waitFor(() => {
      expect(apiPost).toHaveBeenCalledWith("/mentorApplications", expect.any(FormData));
      const payload = apiPost.mock.calls[0][1];
      expect(payload.get("email")).toBe("applicant@example.com");
      expect(payload.get("photo")).toBe(resizedFile);
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("AP-2026-ABC123");
    expect(screen.getByRole("alert")).toHaveTextContent("emailed this ID");
    expect(screen.queryByText(/Uploaded image size:/)).not.toBeInTheDocument();
  });

  it("shows a compressed-image warning for a resized image over 1 MB", async () => {
    apiGet.mockResolvedValue({ data: [{ key: "isAcceptingResponse", value: true }] });
    const largeResizedFile = new File(["x".repeat(1025 * 1024)], "profile.jpg", { type: "image/jpeg" });
    resizeImage.mockResolvedValue(largeResizedFile);
    render(<MemoryRouter><JoinAsMentor /></MemoryRouter>);

    await screen.findByLabelText("Name");
    const file = new File(["dummy"], "profile.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText(/Profile Photo/), { target: { files: [file] } });

    expect(await screen.findByText(/Uploaded image size:/)).toHaveTextContent("1025.00 KB");
    expect(screen.getByText("1025.00 KB")).toHaveClass("text-red-600");
    expect(screen.getByText("Please upload a compressed image.")).toBeInTheDocument();
  });

  it("submits the contact form and shows delivery feedback", async () => {
    apiPost.mockResolvedValue({ data: { message: "Your message has been sent." } });
    render(<ConnectWithUs />);
    fireEvent.change(screen.getByPlaceholderText("Name"), { target: { value: "Visitor" } });
    fireEvent.change(screen.getByPlaceholderText("E-mail"), { target: { value: "visitor@example.com" } });
    fireEvent.change(screen.getByPlaceholderText("Put your thoughts here."), { target: { value: "I would like to help." } });
    fireEvent.click(screen.getByRole("button", { name: "Connect" }));

    await waitFor(() => expect(apiPost).toHaveBeenCalledWith("/contact", expect.objectContaining({ message: "I would like to help." })));
    expect(await screen.findByRole("alert")).toHaveTextContent("message has been sent");
  });
});