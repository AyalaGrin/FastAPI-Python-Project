/** Base URL of the FastAPI server */
export const API_URL = 'http://localhost:8000';

/** Log the user out after this much time without any activity */
export const IDLE_TIMEOUT_MS = 15 * 60 * 1000;

/** Show a warning this long before the idle logout */
export const IDLE_WARNING_MS = 60 * 1000;
