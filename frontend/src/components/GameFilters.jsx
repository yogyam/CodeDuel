import { useState, useEffect } from 'react';
import './GameFilters.css';

// Problem categories with their optional sub-topics
const CATEGORIES = [
    {
        value: 'DYNAMIC_PROGRAMMING',
        label: 'Dynamic Programming',
        subtypes: ['Knapsack Variants', 'Longest Common Subsequence', 'String DP', 'State Machine DP', '2D Grid DP', 'Interval DP']
    },
    {
        value: 'GRAPHS',
        label: 'Graphs',
        subtypes: ['Shortest Path', 'Minimum Spanning Tree', 'Topological Sort', 'Connected Components', 'Cycle Detection', 'BFS/DFS Traversal']
    },
    {
        value: 'TREES',
        label: 'Trees',
        subtypes: ['Binary Search Tree', 'Tree Traversal', 'Lowest Common Ancestor', 'Path Sum Problems', 'Tree DP']
    },
    {
        value: 'GREEDY',
        label: 'Greedy',
        subtypes: ['Interval Scheduling', 'Activity Selection', 'Huffman Coding', 'Job Sequencing']
    },
    {
        value: 'BINARY_SEARCH',
        label: 'Binary Search',
        subtypes: ['Search in Sorted Array', 'Binary Search on Answer', 'Element Finding', 'Lower/Upper Bound']
    },
    {
        value: 'SORTING_SEARCHING',
        label: 'Sorting & Searching',
        subtypes: ['Custom Comparators', 'Two Pointers', 'Sliding Window', 'Merge Sort Applications']
    },
    {
        value: 'ARRAYS_HASHING',
        label: 'Arrays & Hashing',
        subtypes: ['Prefix Sum', 'Kadane\'s Algorithm', 'Hash Map Techniques', 'Subarray Problems']
    },
    {
        value: 'BACKTRACKING',
        label: 'Backtracking',
        subtypes: ['N-Queens Variants', 'Subset Generation', 'Permutations', 'Combination Sum']
    }
];

const DIFFICULTIES = [
    { value: 'EASY', label: 'Easy' },
    { value: 'MEDIUM', label: 'Medium' },
    { value: 'HARD', label: 'Hard' },
    { value: 'EXPERT', label: 'Expert' }
];

/**
 * Problem setup for the host: category, difficulty and an optional sub-topic.
 */
function GameFilters({ onFiltersChange, initialFilters, disabled = false }) {
    const [category, setCategory] = useState(initialFilters?.category || 'DYNAMIC_PROGRAMMING');
    const [difficulty, setDifficulty] = useState(initialFilters?.difficulty || 'MEDIUM');
    const [subtype, setSubtype] = useState(initialFilters?.subtype || '');

    const selectedCategory = CATEGORIES.find(c => c.value === category);

    // Notify parent when filters change
    useEffect(() => {
        if (onFiltersChange) {
            onFiltersChange({ category, difficulty, subtype });
        }
    }, [category, difficulty, subtype, onFiltersChange]);

    const handleCategoryChange = (value) => {
        setCategory(value);
        setSubtype(''); // Sub-topics belong to a category, so reset when it changes
    };

    return (
        <div className="filters">
            <fieldset className="filter-group" disabled={disabled}>
                <legend className="filter-legend">Topic</legend>
                <div className="chips">
                    {CATEGORIES.map(cat => (
                        <button
                            key={cat.value}
                            type="button"
                            className="chip"
                            aria-pressed={category === cat.value}
                            onClick={() => handleCategoryChange(cat.value)}
                        >
                            {cat.label}
                        </button>
                    ))}
                </div>
            </fieldset>

            <fieldset className="filter-group" disabled={disabled}>
                <legend className="filter-legend">Difficulty</legend>
                <div className="segments">
                    {DIFFICULTIES.map(diff => (
                        <button
                            key={diff.value}
                            type="button"
                            className="segment"
                            aria-pressed={difficulty === diff.value}
                            onClick={() => setDifficulty(diff.value)}
                        >
                            {diff.label}
                        </button>
                    ))}
                </div>
            </fieldset>

            {selectedCategory?.subtypes && (
                <fieldset className="filter-group" disabled={disabled}>
                    <legend className="filter-legend">
                        Focus <span className="filter-optional">(optional)</span>
                    </legend>
                    <div className="chips">
                        <button
                            type="button"
                            className="chip chip-small"
                            aria-pressed={subtype === ''}
                            onClick={() => setSubtype('')}
                        >
                            Any
                        </button>
                        {selectedCategory.subtypes.map(sub => (
                            <button
                                key={sub}
                                type="button"
                                className="chip chip-small"
                                aria-pressed={subtype === sub}
                                onClick={() => setSubtype(sub)}
                            >
                                {sub}
                            </button>
                        ))}
                    </div>
                </fieldset>
            )}
        </div>
    );
}

export default GameFilters;
