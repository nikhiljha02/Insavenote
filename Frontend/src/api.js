const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();

const defaultApiUrl = import.meta.env.DEV ? "http://localhost:8080" : "";
export const API_BASE = (configuredApiUrl || defaultApiUrl).replace(/\/+$/, "");

export function apiUrl(path) {
  const relativePath = `/${String(path).replace(/^\/+/, "")}`;
  console.log(API_BASE ? `${API_BASE}${relativePath}` : relativePath);
  return API_BASE ? `${API_BASE}${relativePath}` : relativePath;
}
