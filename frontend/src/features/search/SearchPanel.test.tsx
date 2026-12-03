
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import '@testing-library/jest-dom/vitest'
// Mock API module: không gọi Backend thật
vi.mock('../../lib/api', () => ({
    searchCatalog: vi.fn(),
}))

import { searchCatalog } from '../../lib/api'
import { Discover } from './SearchPanel'

const mockSearch = vi.mocked(searchCatalog)

describe('US-001 AC3 - Search error handling', () => {
    beforeEach(() => {
        mockSearch.mockReset()
    })

    it('shows Empty State when provider returns no tracks', async () => {
        // Arrange: Provider trả kết quả rỗng
        mockSearch.mockResolvedValue([])

        render(<Discover query="" />)

        // Act: Người dùng tìm bài hát
        const user = userEvent.setup()

        await user.type(
            screen.getByRole('textbox', {
                name: /search tracks and artists/i,
            }),
            'unknown song',
        )

        await user.click(
            screen.getByRole('button', {
                name: /^search$/i,
            }),
        )

        // Assert: Hiển thị Empty State
        expect(
            await screen.findByText('No tracks found'),
        ).toBeInTheDocument()

        expect(mockSearch).toHaveBeenCalledTimes(1)

        expect(mockSearch).toHaveBeenCalledWith(
            'unknown song',
            expect.any(AbortSignal),
        )

        // Không hiển thị danh sách bài hát giả
        expect(
            screen.queryByRole('region', {
                name: 'Search results',
            }),
        ).not.toBeInTheDocument()
    })

    it('shows Error State when provider times out', async () => {
        // Arrange: Mô phỏng lỗi timeout
        mockSearch.mockRejectedValue(
            new Error(
                'Music provider timed out. Please try again.',
            ),
        )

        render(<Discover query="" />)

        // Act: Người dùng tìm bài hát
        const user = userEvent.setup()

        await user.type(
            screen.getByRole('textbox', {
                name: /search tracks and artists/i,
            }),
            'Den Vau',
        )

        await user.click(
            screen.getByRole('button', {
                name: /^search$/i,
            }),
        )

        // Assert: Hiển thị Error State
        expect(
            await screen.findByText('Unable to search'),
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                'Music provider timed out. Please try again.',
            ),
        ).toBeInTheDocument()

        expect(mockSearch).toHaveBeenCalledTimes(1)

        // Không hiển thị danh sách bài hát giả
        expect(
            screen.queryByRole('region', {
                name: 'Search results',
            }),
        ).not.toBeInTheDocument()
    })
})
