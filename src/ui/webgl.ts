// WebGL_Support: a throwaway canvas that gets a webgl2 context (Requirements 48.7, 49.1). No three.js here,
// so the main chunk can probe before it asks for the Three_Chunk.

/** True when this browser gives a WebGL2 context. */
export function probeWebGL2(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (gl === null) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}
