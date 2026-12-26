// Client helper: returns the parsed { success, data, error } JSON, never throws.
export async function api(url, options = {}) {
  try {
    const isForm = options.body instanceof FormData;
    const res = await fetch(url, {
      ...options,
      headers: isForm ? options.headers : { "Content-Type": "application/json", ...(options.headers || {}) },
      body: options.body && !isForm && typeof options.body !== "string" ? JSON.stringify(options.body) : options.body,
    });
    return await res.json();
  } catch {
    return { success: false, data: null, error: "Network error" };
  }
}
