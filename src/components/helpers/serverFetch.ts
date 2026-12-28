import {
  cleanRequest,
  type ContentResponse,
  type ContentsResponse,
  ErrorCode,
  type ErrorResponse,
  HEADER_JUKI_FORWARDED_HOST,
} from '@juki-team/commons';
import { JUKI_SERVICE_V2_URL } from '../../constants/settings';
import { isBrowser } from './commons';
import { getAuthorizedRequest } from './fetch';

const SERVER_REQUEST_TIMEOUT = 5000;

export interface ServerRequestContext {
  // what `await headers()` and `await cookies()` of next/headers return (base-ui doesn't depend on next)
  headers: { get: (name: string) => string | null };
  cookies: { getAll: () => { name: string; value: string }[] };
  timeout?: number;
}

/**
 * The URL of an API endpoint for a request made from the server of a UI. With JUKI_SERVICE_V2_INTERNAL_URL (runtime, e.g.
 * http://<api service>:3000/v2) it goes through the Docker network: a container may not reach the public domain of a
 * service of its own host. Without it, or in the browser, the URL doesn't change.
 */
export const toServerApiUrl = (url: string): string => {
  const internalUrl = typeof process !== 'undefined' ? process.env?.JUKI_SERVICE_V2_INTERNAL_URL : undefined;
  if (isBrowser() || !internalUrl || !JUKI_SERVICE_V2_URL || !url.startsWith(JUKI_SERVICE_V2_URL)) {
    return url;
  }
  return internalUrl.replace(/\/+$/, '') + url.slice(JUKI_SERVICE_V2_URL.replace(/\/+$/, '').length);
};

/**
 * GET from the server of a UI to the API with the host and the cookies of the visitor.
 * It never throws, and gives up after `timeout` ms so an unreachable API doesn't block the render.
 */
export const getServerRequest = async <T extends ContentResponse<unknown> | ContentsResponse<unknown>>(
  url: string,
  { headers, cookies, timeout = SERVER_REQUEST_TIMEOUT }: ServerRequestContext,
): Promise<T | ErrorResponse> => {
  try {
    // the default port is dropped: browsers never send it and the API rejects an origin with a port
    const host = (headers.get('host') || '').replace(/:443$/, '');
    const protocol = headers.get('x-forwarded-proto') ?? 'https';
    const origin = `${protocol}://${host}`;
    const cookieHeader = cookies
      .getAll()
      .map((c) => `${c.name}=${c.value}`)
      .join('; ');

    return cleanRequest<T>(
      await getAuthorizedRequest(encodeURI(toServerApiUrl(url)), {
        headers: {
          origin,
          referer: origin + '/',
          [HEADER_JUKI_FORWARDED_HOST]: host,
          Cookie: cookieHeader,
        },
        signal: AbortSignal.timeout(timeout),
      }),
    );
  } catch (error) {
    const message = (error as Error)?.message ?? `Error on get "${url}"`;
    return {
      success: false,
      message,
      errors: [
        {
          code: ErrorCode.ERR500,
          detail: message,
          message: (error as Error)?.stack ?? `Error on get "${url}" ${error}`,
        },
      ],
    };
  }
};
