import axios from 'axios';

const DEFAULT_TIMEOUT_MS = Number(process.env.PING_TIMEOUT_MS) || 5000;

/**
 * Executes an HTTP GET health check against the target URL with a strict timeout.
 * Never throws on network or HTTP status errors; returns a normalized result object.
 *
 * @param {string} url - Endpoint URL (http/https)
 * @param {number} expectedStatus - Expected HTTP status code (e.g. 200)
 * @param {object} [options]
 * @param {number} [options.timeoutMs=5000] - Request timeout in milliseconds
 * @param {object} [options.httpClient=axios] - Injectable client for unit/integration tests
 */
export async function executePing(url, expectedStatus = 200, options = {}) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const httpClient = options.httpClient ?? axios;
  const startedAt = performance.now();

  try {
    const response = await httpClient.get(url, {
      timeout: timeoutMs,
      // Treat 4xx/5xx as resolved responses so we can record exact statusCode and mismatch details.
      validateStatus: () => true,
      headers: {
        'User-Agent': 'PulseGuard-Monitor/1.0',
        Accept: '*/*',
      },
      maxRedirects: 5,
    });

    const responseTimeMs = Math.max(0, Math.round(performance.now() - startedAt));
    const statusCode = response.status;
    const isSuccess = statusCode === expectedStatus;

    return {
      statusCode,
      responseTimeMs,
      isSuccess,
      errorMessage: isSuccess
        ? null
        : `Expected HTTP ${expectedStatus} but received HTTP ${statusCode}`,
    };
  } catch (err) {
    const responseTimeMs = Math.max(0, Math.round(performance.now() - startedAt));
    let errorMessage = err?.message || 'Unknown network error';

    if (err?.code === 'ECONNABORTED' || err?.code === 'ETIMEDOUT') {
      errorMessage = `Request timed out after ${timeoutMs}ms`;
    } else if (err?.code === 'ENOTFOUND') {
      errorMessage = `Host not found (DNS resolution failed for ${url})`;
    } else if (err?.code === 'ECONNREFUSED') {
      errorMessage = 'Connection refused by target host';
    } else if (err?.code === 'ECONNRESET') {
      errorMessage = 'Connection reset by peer';
    } else if (err?.code === 'ERR_TLS_CERT_ALTNAME_INVALID' || err?.code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE') {
      errorMessage = `TLS certificate error: ${err.message}`;
    }

    return {
      statusCode: null,
      responseTimeMs,
      isSuccess: false,
      errorMessage,
    };
  }
}
