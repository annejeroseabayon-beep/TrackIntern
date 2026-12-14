import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Attendance from "./Attendance";
import { apiFetch } from "../api";

jest.mock("./StudentLayout", () => {
  const ReactModule = require("react");
  return ({ children }) => ReactModule.createElement("div", null, children);
});
jest.mock("../api", () => ({ apiFetch: jest.fn() }));

const jsonResponse = (data) => ({
  ok: true,
  json: async () => data,
});

function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

describe("attendance calendar", () => {
  beforeEach(() => {
    apiFetch.mockReset();
  });

  it("shows attendance marks and lets a user mark present without uploading proof", async () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const today = formatLocalDate(now);
    const absentDate = formatLocalDate(new Date(year, month, now.getDate() === 1 ? 2 : 1));
    const yesterday = new Date(year, month, now.getDate() - 1);
    const attendanceRecord = {
      id: "attendance-absent",
      date: absentDate,
      status: "absent",
    };

    apiFetch.mockImplementation((url) => {
      if (url.startsWith("/api/attendance?month=")) {
        return Promise.resolve(jsonResponse({ attendance: [attendanceRecord] }));
      }
      if (url === "/api/auth/me") {
        return Promise.resolve(jsonResponse({ createdAt: "2000-01-01T00:00:00.000Z" }));
      }
      return Promise.resolve(jsonResponse({
        id: "attendance-present",
        date: today,
        status: "present",
      }));
    });

    render(<Attendance />);

    const absentButton = await screen.findByRole("button", {
      name: `${absentDate}, Absent`,
    });
    expect(absentButton).toBeTruthy();
    if (now.getDate() > 1) {
      expect(screen.getByRole("button", {
        name: `${formatLocalDate(yesterday)}, Absent`,
      })).toBeTruthy();
    }
    expect(screen.queryByLabelText("Upload Login Proof")).toBeNull();

    const todayButton = screen.getByRole("button", {
      name: `${today}, No attendance mark`,
    });
    fireEvent.click(todayButton);
    fireEvent.click(screen.getByRole("button", { name: "Mark Present" }));

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith("/api/attendance", expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ date: today, status: "present" }),
      }));
      expect(screen.getByRole("button", { name: `${today}, Present` })).toBeTruthy();
    });
    expect(screen.getByText("Attendance recorded")).toBeTruthy();
  });
});
