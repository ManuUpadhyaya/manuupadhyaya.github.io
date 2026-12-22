export async function fetchJsonDataset(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Lyapunov data request failed (${response.status})`);

  // Fetch already decodes files served with Content-Encoding: gzip.
  const compressed = String(url).split(/[?#]/, 1)[0].endsWith(".gz");
  if (!compressed || /\bgzip\b/i.test(response.headers.get("content-encoding"))) return response.json();
  return new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).json();
}
