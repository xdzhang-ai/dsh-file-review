/** Browser Typert contribution for the Host file-review service. */

import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { RemoteResult, TypertRemoteContribution } from '@deepseek-ai/dsh-typert-protocol'
import type {
  FileReviewContextRequest,
  FileReviewContextResult,
  FileReviewRequest,
  FileReviewResult,
} from './change-types.ts'
import { FILE_REVIEW_INVOCATIONS, PACKAGE_NAME } from './typert-descriptors.ts'

declare module '@deepseek-ai/dsh-typert-protocol' {
  interface TypertRemoteNamespaceMap {
    fileReview: {
      status: (
        agentId: SessionId,
        request: FileReviewRequest,
      ) => Promise<RemoteResult<FileReviewResult>>
      apply: (
        agentId: SessionId,
        request: FileReviewRequest,
      ) => Promise<RemoteResult<FileReviewResult>>
      context: (
        agentId: SessionId,
        request: FileReviewContextRequest,
      ) => Promise<RemoteResult<FileReviewContextResult>>
    }
  }
  interface TypertRemoteMap {
    'fileReview/status': (
      agentId: SessionId,
      request: FileReviewRequest,
    ) => Promise<RemoteResult<FileReviewResult>>
    'fileReview/apply': (
      agentId: SessionId,
      request: FileReviewRequest,
    ) => Promise<RemoteResult<FileReviewResult>>
    'fileReview/context': (
      agentId: SessionId,
      request: FileReviewContextRequest,
    ) => Promise<RemoteResult<FileReviewContextResult>>
  }
  interface TypertRemoteScopeMap {
    'agent:fileReview/status': (
      request: FileReviewRequest,
    ) => Promise<RemoteResult<FileReviewResult>>
    'agent:fileReview/apply': (
      request: FileReviewRequest,
    ) => Promise<RemoteResult<FileReviewResult>>
    'agent:fileReview/context': (
      request: FileReviewContextRequest,
    ) => Promise<RemoteResult<FileReviewContextResult>>
  }
}

export const TYPERT_REMOTE: TypertRemoteContribution = {
  package: PACKAGE_NAME,
  descriptors: FILE_REVIEW_INVOCATIONS,
}

export default TYPERT_REMOTE
