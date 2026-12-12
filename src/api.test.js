import { apiFetch } from "./api";

describe("apiFetch", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("refreshes an expired session once and retries the request", async () => {
    const success = { status: 200, ok: true };
    jest.spyOn(global, "fetch")
      .mockResolvedValueOnce({ status: 401, ok: false })
      .mockResolvedValueOnce({ status: 200, ok: true })
      .mockResolvedValueOnce(success);

    await expect(apiFetch("/api/conversations")).resolves.toBe(success);
    expect(global.fetch).toHaveBeenNthCalledWith(
      1,
      "/api/conversations",
      { credentials: "same-origin" }
    );
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      "/api/auth/refresh",
      { method: "POST", credentials: "same-origin" }
    );
    expect(global.fetch).toHaveBeenCalledTimes(3);
  });

  it("returns the original unauthorized response when refresh fails", async () => {
    const unauthorized = { status: 401, ok: false };
    jest.spyOn(global, "fetch")
      .mockResolvedValueOnce(unauthorized)
      .mockResolvedValueOnce({ status: 401, ok: false });

    await expect(apiFetch("/api/conversations")).resolves.toBe(unauthorized);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });
});
