interface ViteTypeOptions {
  // Reading an import.meta.env variable that is not declared below is a type error.
  strictImportMetaEnv: unknown;
}

interface ImportMetaEnv {
  /** Base URL of the API as seen by the browser. Defaults to "/api" (same origin, through the proxy). */
  readonly VITE_API_BASE_URL?: string;
}
