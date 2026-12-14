import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { apiFetch } from "../api";
import Home from "./Home";

jest.mock("react-router-dom", () => {
    const ReactModule = require("react");
    const Link = ({ to, children, ...props }) => ReactModule.createElement(
        "a",
        { href: to, ...props },
        children
    );
    const NavLink = ({ end, ...props }) => ReactModule.createElement(Link, props);

    return {
        Link,
        NavLink,
        useNavigate: () => jest.fn(),
    };
});

jest.mock("../api", () => ({
    apiFetch: jest.fn(),
}));

const response = (data) => ({
    ok: true,
    text: async () => JSON.stringify(data),
});

describe("internship applications", () => {
    beforeEach(() => {
        localStorage.setItem("user", JSON.stringify({ uid: "student-1", username: "student" }));
        apiFetch.mockReset();
    });

    afterEach(() => {
        localStorage.clear();
    });

    it("submits an optional resume with the application", async () => {
        apiFetch.mockImplementation((url) => {
            if (url === "/api/applications?limit=100") {
                return Promise.resolve(response({ applications: [] }));
            }
            if (url === "/api/internships?limit=100") {
                return Promise.resolve(response({
                    internships: [{
                        id: "it-frontend",
                        title: "Frontend Developer Intern",
                        organization: "Brightbyte Studio",
                        category: "Information Technology",
                        description: "Build web interfaces.",
                        requirements: ["React"],
                    }],
                }));
            }
            return Promise.resolve(response({
                id: "application-1",
                internshipId: "it-frontend",
                status: "Applied",
                hasResume: true,
            }));
        });

        render(<Home />);
        const applyButton = (await screen.findAllByRole("button", { name: "Apply" }))[0];
        await waitFor(() => expect(applyButton.disabled).toBe(false));
        fireEvent.click(applyButton);

        const resume = new File(["resume"], "intern-resume.pdf", { type: "application/pdf" });
        fireEvent.change(screen.getByLabelText("Resume (optional)"), {
            target: { files: [resume] },
        });
        fireEvent.click(screen.getByRole("button", { name: "Submit application" }));

        await waitFor(() => {
            expect(apiFetch).toHaveBeenCalledWith("/api/applications", expect.objectContaining({
                method: "POST", body: expect.any(FormData),
            }));
        });
        const submittedForm = apiFetch.mock.calls.find(([url]) => url === "/api/applications")[1].body;
        expect(submittedForm.get("internshipId")).toBe("it-frontend");
        expect(submittedForm.get("resume").name).toBe("intern-resume.pdf");
        expect(await screen.findByText("Applied")).toBeTruthy();
    });
});
