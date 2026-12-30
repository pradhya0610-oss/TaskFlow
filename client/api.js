export async function api(path, method = "GET", data, key) {
  const headers = {
    "Content-Type": "application/json",
    Authorization: "Bearer " + sessionStorage.token,
  };
  if (key) headers["Idempotency-Key"] = key;
  const response = await fetch("/api/" + path, {
    method,
    headers,
    body: JSON.stringify(data),
  });
  const body = await response.json();
  if (response.status === 401 && sessionStorage.token) {
    sessionStorage.clear();
    location.reload();
  }
  if (!response.ok) throw Error(body.error || "Request failed");
  return body;
}
