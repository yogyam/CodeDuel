import './TestPips.css';

/**
 * One square per test case: filled when the test passed.
 */
function TestPips({ passed, total, animated = false }) {
    const pips = Array.from({ length: total }, (_, i) => i < passed);

    return (
        <div
            className={`pips ${animated ? 'pips-animated' : ''}`}
            role="img"
            aria-label={`${passed} of ${total} tests passed`}
        >
            {pips.map((isPassed, i) => (
                <span
                    key={i}
                    className={`pip ${isPassed ? 'pip-passed' : ''}`}
                    style={animated ? { animationDelay: `${400 + i * 190}ms` } : undefined}
                />
            ))}
        </div>
    );
}

export default TestPips;
