import { apiFetch } from "../api";

export async function requestJson(url, options) {
  const response = await apiFetch(url, options);
  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(response.ok ? "The server returned an invalid response." : "The request failed.");
  }
  if (!response.ok) throw new Error(data.error || "The request failed.");
  return data;
}

export function jsonOptions(method, body) {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}
