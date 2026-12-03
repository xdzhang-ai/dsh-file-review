// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ConfigForm, ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FileReviewContextRequest, FileReviewContextResult } from '../src/change-types.ts'
import type { Config } from '../src/settings-contract.ts'
import { ReviewContent } from '../src/client/ReviewContent.tsx'
import { en, type DeliverablesKey } from '../src/client/locales.ts'

afterEach(cleanup)

const t = (key: DeliverablesKey, params?: Record<string, string>) =>
  en[key].replace(/\{([^}]+)\}/g, (_, name: string) => params?.[name] ?? '')

const hunk = (oldText: string, newText: string, start: number) => ({
  path: 'a.txt',
  oldText,
  newText,
  oldStart: start,
  newStart: start,
})

// Two hunks of one file with 30 unchanged lines between them: the payload only
// carries the count, so the panel has to read those lines back from the Host.
const reviews = [
  {
    path: 'a.txt',
    diffs: [
      hunk('l1\nl2\nl3\nl4\nl5\nl6\nl7\nl8\nl9', 'l1\nl2\nX3\nl4\nl5\nl6\nl7\nl8\nl9', 1),
      hunk(
        'l40\nl41\nl42\nl43\nl44\nl45\nl46\nl47\nl48',
        'l40\nl41\nY43\nl44\nl45\nl46\nl47\nl48\nl49',
        40,
      ),
    ],
  },
]

const RUN_LINES = Array.from({ length: 30 }, (_, index) => `gap line ${index + 1}`)

function settingsForm(): ConfigForm<Config> {
  let snapshot: ConfigFormSnapshot<Config> = {
    status: 'ready',
    // Unified layout keeps one line per source line, so counts below are exact.
    value: { diffLayout: 'unified' },
    base: {},
    user: {},
    revision: 1,
    writable: true,
    mode: 'host',
  }
  const listeners = new Set<() => void>()
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    set: vi.fn(async (field, value) => {
      snapshot = { ...snapshot, value: { ...snapshot.value, [field]: value } }
      for (const listener of listeners) listener()
    }),
    unset: vi.fn(),
    mutate: vi.fn(),
  }
}

function renderReview(
  loadContext?: (request: FileReviewContextRequest) => Promise<FileReviewContextResult>,
) {
  return render(
    <ReviewContent
      reviews={reviews}
      sessionId="sidebar"
      turn={1}
      closingSeq={2}
      settings={settingsForm()}
      openFile={() => {}}
      loadContext={loadContext}
      t={t}
    />,
  )
}

describe('collapsed runs between hunks', () => {
  // 回归：跨 hunk 的折叠条曾经是不可点的 div，用户点了没有反应。它必须是按钮。
  it('renders the run as a real button when the panel can read it back', () => {
    const { container } = renderReview(async () => ({ state: 'ok', lines: RUN_LINES }))
    const banner = screen.getByRole('button', { name: '30 unchanged lines' })
    expect(banner.tagName).toBe('BUTTON')
    expect(banner.getAttribute('aria-expanded')).toBeNull()
    expect(container.querySelectorAll('[data-diff] [data-line-kind]')).toHaveLength(18)
  })

  // 回归：点击后应请求「当前文件第 10 行起的 30 行」，并把它们作为上下文行展开。
  it('reads the run once and expands it inline', async () => {
    const loadContext = vi.fn(async () => ({ state: 'ok' as const, lines: RUN_LINES }))
    const { container } = renderReview(loadContext)
    fireEvent.click(screen.getByRole('button', { name: '30 unchanged lines' }))

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Hide 30 unchanged lines' })).toBeTruthy(),
    )
    expect(loadContext).toHaveBeenCalledTimes(1)
    expect(loadContext).toHaveBeenCalledWith({ path: 'a.txt', start: 10, count: 30 })
    expect(screen.getByText('gap line 1')).toBeTruthy()
    expect(container.querySelectorAll('[data-diff] [data-line-kind]')).toHaveLength(48)

    fireEvent.click(screen.getByRole('button', { name: 'Hide 30 unchanged lines' }))
    await waitFor(() => expect(screen.queryByText('gap line 1')).toBeNull())
    expect(container.querySelectorAll('[data-diff] [data-line-kind]')).toHaveLength(18)

    // Re-expanding reuses the loaded text instead of asking the Host again.
    fireEvent.click(screen.getByRole('button', { name: '30 unchanged lines' }))
    await waitFor(() => expect(screen.getByText('gap line 1')).toBeTruthy())
    expect(loadContext).toHaveBeenCalledTimes(1)
  })

  // 文件在本轮之后被改动导致行数不足时，条带说明原因，而不是展开错误内容。
  it('explains stale runs instead of expanding them', async () => {
    const loadContext = vi.fn(async () => ({ state: 'stale' as const, lines: [] }))
    renderReview(loadContext)
    fireEvent.click(screen.getByRole('button', { name: '30 unchanged lines' }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: en['review.unavailableUnchanged'] })).toBeTruthy(),
    )
    expect(screen.queryByText('gap line 1')).toBeNull()
  })

  // 没有 Host 读回通道时（例如无会话的嵌入场景）保持原有的只读样式。
  it('keeps the count-only banner when no reader is available', () => {
    const { container } = renderReview()
    expect(screen.getByText('30 unchanged lines')).toBeTruthy()
    expect(container.querySelector('[data-context-run]')).toBeNull()
    expect(container.querySelector('div[class*="unifiedOmitted"]')).toBeTruthy()
  })
})
