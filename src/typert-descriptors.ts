/** Strict Typert codecs shared by the Host and browser contribution artifacts. */

import { z } from 'zod'
import type { InvocationDescriptor } from '@deepseek-ai/dsh-typert-protocol'

export const PACKAGE_NAME = 'dsh-file-review'

const diffSchema = z.object({
  path: z.string(),
  oldText: z.string().nullable(),
  newText: z.string(),
  oldStart: z.number().int().min(1).optional(),
  newStart: z.number().int().min(1).optional(),
  lifecycle: z
    .object({
      kind: z.enum(['create', 'delete']),
      mode: z.number().int().min(0).max(0o777),
    })
    .optional(),
})

const requestSchema = z.object({
  action: z.enum(['undo', 'redo']),
  files: z.array(
    z.object({
      path: z.string(),
      diffs: z.array(diffSchema),
      complete: z.literal(false).optional(),
    }),
  ),
})

const resultSchema = z.object({
  files: z.array(
    z.object({
      path: z.string(),
      state: z.enum(['applied', 'undone', 'conflict', 'unsupported', 'error']),
      changed: z.boolean(),
      reason: z.string().optional(),
    }),
  ),
})

const agentCodec = {
  mode: 'strict' as const,
  typeSymbol: '@deepseek-ai/dsh-session/types#SessionId',
  create: () => z.intersection(z.string(), z.unknown()),
}

const requestCodec = {
  mode: 'strict' as const,
  typeSymbol: `${PACKAGE_NAME}#FileReviewRequest`,
  create: () => requestSchema,
}

const resultCodec = {
  mode: 'strict' as const,
  typeSymbol: `${PACKAGE_NAME}#FileReviewResult`,
  create: () => resultSchema,
}

const contextRequestSchema = z.object({
  path: z.string(),
  start: z.number().int().min(1),
  count: z.number().int().min(0),
})

const contextResultSchema = z.object({
  state: z.enum(['ok', 'stale', 'missing', 'error']),
  lines: z.array(z.string()),
  reason: z.string().optional(),
})

const contextRequestCodec = {
  mode: 'strict' as const,
  typeSymbol: `${PACKAGE_NAME}#FileReviewContextRequest`,
  create: () => contextRequestSchema,
}

const contextResultCodec = {
  mode: 'strict' as const,
  typeSymbol: `${PACKAGE_NAME}#FileReviewContextResult`,
  create: () => contextResultSchema,
}

/** Wire codecs for every Remote method the review panel can call. */
const METHODS = {
  status: { request: requestCodec, result: resultCodec },
  apply: { request: requestCodec, result: resultCodec },
  context: { request: contextRequestCodec, result: contextResultCodec },
} as const

type ReviewMethod = keyof typeof METHODS

function descriptor(method: ReviewMethod): InvocationDescriptor {
  const codecs = METHODS[method]
  return {
    id: `${PACKAGE_NAME}#fileReview/${method}`,
    service: 'fileReview',
    namespace: 'fileReview',
    method,
    invocation: { kind: 'direct' },
    scope: { context: 'agent', wire: 'agentId' },
    parameters: [
      {
        name: 'agent',
        wire: 'agentId',
        source: 'lookup',
        lookup: 'agent',
        codec: agentCodec,
      },
      {
        name: 'request',
        wire: 'request',
        source: 'json',
        codec: codecs.request,
      },
    ],
    result: codecs.result,
  }
}

export const FILE_REVIEW_INVOCATIONS: readonly InvocationDescriptor[] = [
  descriptor('status'),
  descriptor('apply'),
  descriptor('context'),
]
