/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  /** Cognito app client (no secret) and region (or the user pool id, whose prefix is the region). */
  readonly VITE_COGNITO_CLIENT_ID?: string;
  readonly VITE_COGNITO_REGION?: string;
  readonly VITE_COGNITO_USER_POOL_ID?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
