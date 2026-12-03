import type { SearchFilters as SearchFiltersType } from '../../types/search'
import { EMPTY_SEARCH_FILTERS } from '../../types/search'
import './search-filters.css'

type DurationPreset = 'any' | 'short' | 'medium' | 'long' | 'custom'

interface SearchFiltersProps {
    filters: SearchFiltersType
    availableArtists: string[]
    availableVersions: string[]

    onChange: (filters: SearchFiltersType) => void
    onApply: () => void
    onClear: () => void

    isLoading?: boolean
}

function getDurationPreset(filters: SearchFiltersType): DurationPreset {
    const min = filters.min_duration_seconds
    const max = filters.max_duration_seconds

    if (min === null && max === null) return 'any'
    if (min === null && max === 179) return 'short'
    if (min === 180 && max === 300) return 'medium'
    if (min === 301 && max === null) return 'long'

    return 'custom'
}

export function SearchFilters({
    filters,
    availableArtists,
    availableVersions,
    onChange,
    onApply,
    onClear,
    isLoading = false,
}: SearchFiltersProps) {
    const hasActiveFilters =
        filters.artist !== null ||
        filters.min_duration_seconds !== null ||
        filters.max_duration_seconds !== null ||
        filters.version !== null

    const durationPreset = getDurationPreset(filters)

    const updateArtist = (artist: string) => {
        onChange({
            ...filters,
            artist: artist || null,
        })
    }

    const updateVersion = (version: string) => {
        onChange({
            ...filters,
            version: version || null,
        })
    }

    const updateDuration = (preset: string) => {
        let min: number | null = null
        let max: number | null = null

        switch (preset) {
            case 'short':
                max = 179
                break
            case 'medium':
                min = 180
                max = 300
                break
            case 'long':
                min = 301
                break
        }

        onChange({
            ...filters,
            min_duration_seconds: min,
            max_duration_seconds: max,
        })
    }

    return (
        <section className="search-filters" aria-label="Music search filters">
            <div className="search-filters__header">
                <h3>Filter results</h3>

                <button
                    type="button"
                    onClick={onClear}
                    disabled={isLoading || !hasActiveFilters}
                    className="search-filters__clear"
                >
                    Clear filters
                </button>
            </div>

            <div className="search-filters__grid">
                <label className="search-filters__field">
                    <span>Artist</span>
                    <select
                        value={filters.artist ?? ''}
                        onChange={(event) => updateArtist(event.target.value)}
                        disabled={isLoading}
                    >
                        <option value="">All artists</option>

                        {availableArtists.map((artist) => (
                            <option key={artist} value={artist}>
                                {artist}
                            </option>
                        ))}
                    </select>
                </label>

                <label className="search-filters__field">
                    <span>Duration</span>
                    <select
                        value={durationPreset}
                        onChange={(event) => updateDuration(event.target.value)}
                        disabled={isLoading}
                    >
                        <option value="any">Any duration</option>
                        <option value="short">Under 3 minutes</option>
                        <option value="medium">3–5 minutes</option>
                        <option value="long">Over 5 minutes</option>

                        {durationPreset === 'custom' && (
                            <option value="custom" disabled>
                                Custom duration
                            </option>
                        )}
                    </select>
                </label>

                <label className="search-filters__field">
                    <span>Version</span>
                    <select
                        value={filters.version ?? ''}
                        onChange={(event) => updateVersion(event.target.value)}
                        disabled={isLoading}
                    >
                        <option value="">All versions</option>

                        {availableVersions.map((version) => (
                            <option key={version} value={version}>
                                {version}
                            </option>
                        ))}
                    </select>
                </label>
            </div>

            <div className="search-filters__actions">
                <button
                    type="button"
                    onClick={onApply}
                    disabled={isLoading}
                    className="search-filters__apply"
                >
                    {isLoading ? 'Applying...' : 'Apply filters'}
                </button>
            </div>
        </section>
    )
}

export { EMPTY_SEARCH_FILTERS }
