import './ProblemTitleSelector.css';

/**
 * Step two of problem generation: the host picks one of three generated problem ideas.
 */
function ProblemTitleSelector({ titleOptions, onSelect, disabled = false }) {
    if (!titleOptions || titleOptions.length === 0) {
        return null;
    }

    return (
        <ul className="title-options">
            {titleOptions.map((option, index) => (
                <li key={index}>
                    <button
                        type="button"
                        className="title-option"
                        onClick={() => onSelect(option)}
                        disabled={disabled}
                    >
                        <span className="title-option-name">{option.title}</span>
                        <span className="title-option-desc">{option.briefDescription}</span>
                        {option.concept && <span className="tag">{option.concept}</span>}
                    </button>
                </li>
            ))}
        </ul>
    );
}

export default ProblemTitleSelector;
