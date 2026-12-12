const refreshPath = "/api/auth/refresh";

export async function apiFetch(url, options = {}) {
  const requestOptions = { credentials: "same-origin", ...options };
  const response = await fetch(url, requestOptions);

  if (response.status !== 401 || url === refreshPath) {
    return response;
  }

  const refreshResponse = await fetch(refreshPath, {
    method: "POST",
    credentials: "same-origin",
  });
  if (!refreshResponse.ok) {
    return response;
  }

  return fetch(url, requestOptions);
}
