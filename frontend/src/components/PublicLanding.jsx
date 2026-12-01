import { Link } from 'react-router-dom';
import Logo from './Logo';
import TestPips from './TestPips';
import './PublicLanding.css';

/**
 * Public landing page, shown to signed-out visitors.
 */
function PublicLanding() {
    return (
        <div className="page landing">
            <header className="wrap landing-bar">
                <Logo />
                <nav className="landing-nav" aria-label="Account">
                    <Link className="btn btn-quiet" to="/login">Log in</Link>
                    <Link className="btn btn-primary" to="/signup">Create account</Link>
                </nav>
            </header>

            <main className="wrap landing-hero">
                <div className="hero-copy">
                    <h1 className="display hero-title">
                        Two players. One problem. First to pass every test wins.
                    </h1>
                    <p className="hero-lede">
                        CodeDuel writes a fresh algorithm problem for your room, hands everyone the same
                        editor, and runs each submission against the same hidden tests. Solve in Python,
                        Java, C++ or JavaScript.
                    </p>
                    <div className="hero-actions">
                        <Link className="btn btn-primary" to="/signup">Create account</Link>
                        <Link className="btn btn-ghost" to="/login">Log in</Link>
                    </div>
                </div>

                <RaceCard />
            </main>

            <section className="wrap landing-steps" aria-labelledby="steps-title">
                <h2 id="steps-title" className="display steps-title">How a round works</h2>
                <ol className="steps">
                    <li className="step">
                        <span className="display step-number">1</span>
                        <h3>Open a room</h3>
                        <p>You get a six-character code. Send it to whoever you want to beat.</p>
                    </li>
                    <li className="step">
                        <span className="display step-number">2</span>
                        <h3>Pick the problem</h3>
                        <p>The host chooses a topic and difficulty, then picks one of three generated problems.</p>
                    </li>
                    <li className="step">
                        <span className="display step-number">3</span>
                        <h3>Race</h3>
                        <p>Everyone starts at the same moment. The first submission to pass every test ends the round.</p>
                    </li>
                </ol>
            </section>

            <footer className="wrap landing-footer">
                <span>Built by Yogya Mehrotra</span>
                <a href="https://github.com/yogyam/CodeDuel" target="_blank" rel="noopener noreferrer">
                    Source on GitHub
                </a>
            </footer>
        </div>
    );
}

/**
 * Illustration of a finished round, built from the same pieces as the real race board.
 */
function RaceCard() {
    return (
        <div className="race-card on-slab" aria-hidden="true">
            <div className="race-card-head">
                <span className="race-card-problem">Typo Budget</span>
                <span className="race-card-meta">Dynamic programming, medium</span>
            </div>

            <div className="race-card-lane">
                <span className="player-tile" style={{ '--player': 'var(--blue)' }}>M</span>
                <span className="race-card-name">maya</span>
                <span className="race-card-status race-card-status-won">Won</span>
            </div>
            <div className="race-card-lane">
                <span className="player-tile" style={{ '--player': 'var(--red)' }}>T</span>
                <span className="race-card-name">theo</span>
                <span className="race-card-status">Solving</span>
            </div>

            <div className="race-card-tests">
                <TestPips passed={12} total={12} animated />
                <span className="race-card-count">12 of 12 tests passed</span>
            </div>
        </div>
    );
}

export default PublicLanding;
