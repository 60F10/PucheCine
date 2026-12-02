/** Scopes que pedimos a Google en el login (People API para invitados). */
export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/contacts.readonly",
].join(" ");

/** Cookie httpOnly con el access token de Google (caduca a la hora). */
export const GOOGLE_TOKEN_COOKIE = "pc_google_token";
export const GOOGLE_TOKEN_MAX_AGE = 55 * 60;
