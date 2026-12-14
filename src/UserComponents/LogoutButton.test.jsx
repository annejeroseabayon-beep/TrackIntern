import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import LogoutButton from "./LogoutButton";

const mockNavigate = jest.fn();

jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}));

describe("LogoutButton", () => {
  beforeEach(() => {
    localStorage.clear();
    global.fetch = jest.fn();
    mockNavigate.mockClear();
  });

  it("clears the user and selected course after a successful logout", async () => {
    localStorage.setItem("user", JSON.stringify({ uid: "student-1" }));
    localStorage.setItem("selectedCourse", "Information Technology");
    global.fetch.mockResolvedValue({ ok: true });

    render(<LogoutButton />);
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect((await screen.findByRole("button", { name: "Log out" })).disabled).toBe(false);
    expect(mockNavigate).toHaveBeenCalledWith("/", { replace: true });
    expect(localStorage.getItem("user")).toBeNull();
    expect(localStorage.getItem("selectedCourse")).toBeNull();
  });

  it("keeps the session and reports an error when logout cannot reach the server", async () => {
    localStorage.setItem("user", JSON.stringify({ uid: "student-1" }));
    global.fetch.mockRejectedValue(new TypeError("Network error"));

    render(<LogoutButton />);
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "The server is unavailable. Try again when you are connected."
    );
    expect(localStorage.getItem("user")).toBe(JSON.stringify({ uid: "student-1" }));
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
