import { fetch } from 'expo/fetch'
import type { ZodType } from 'zod'
import { z } from 'zod'

const apiOriginValue_fromConfig_api: unknown = process.env.EXPO_PUBLIC_API_ORIGIN
const apiOrigin_fromConfig_api =
  z.string().optional().parse(apiOriginValue_fromConfig_api) || 'http://127.0.0.1:8080'

export class ApiError extends Error {
  readonly status_fromServer_api: number

  constructor(status_fromInput_api: number, message_fromInput_api: string) {
    super(message_fromInput_api)
    this.name = 'ApiError'
    this.status_fromServer_api = status_fromInput_api
  }

  get status(): number {
    return this.status_fromServer_api
  }
}

export function apiUrl(path_fromInput_api: string): string {
  if (!/^\/api(?:\/|$)/.test(path_fromInput_api))
    throw Error('API paths must begin with /api')
  const origin_fromConfig_api = new URL(apiOrigin_fromConfig_api).origin
  return new URL(path_fromInput_api, origin_fromConfig_api).toString()
}

export async function request(
  path_fromInput_api: string,
  init_fromInput_api?: RequestInit,
): Promise<Response> {
  const response_fromServer_api = await fetch(
    apiUrl(path_fromInput_api),
    init_fromInput_api,
  )
  if (!response_fromServer_api.ok) {
    const body_fromServer_api = (await response_fromServer_api.text()).trim()
    throw new ApiError(
      response_fromServer_api.status,
      body_fromServer_api ||
        response_fromServer_api.statusText ||
        `API request failed with status ${String(response_fromServer_api.status)}`,
    )
  }
  return response_fromServer_api
}

export function json(
  method_fromInput_api: string,
  body_fromInput_api: unknown,
): RequestInit {
  return {
    method: method_fromInput_api,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body_fromInput_api),
  }
}

export async function readJson<T>(
  response_fromInput_api: Response,
  schema_fromInput_api: ZodType<T>,
): Promise<T> {
  let body_fromResponse_api: unknown
  try {
    body_fromResponse_api = await response_fromInput_api.json()
  } catch {
    throw Error('API returned invalid JSON')
  }
  const parsed_fromResponse_api = schema_fromInput_api.safeParse(body_fromResponse_api)
  if (!parsed_fromResponse_api.success) throw Error('API returned an unexpected response')
  return parsed_fromResponse_api.data
}
