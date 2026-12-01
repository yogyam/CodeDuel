import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Logo from './Logo';
import GoogleIcon from './GoogleIcon';
import './AuthPage.css';

/**
 * Login page: email and password, or Google sign-in.
 */
function LoginPage() {
    const { loginWithEmail, loginWithGoogle } = useAuth();

    const [formData, setFormData] = useState({
        email: '',
        password: ''
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
        setError(''); // Clear error on input
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!formData.email || !formData.password) {
            setError('Enter your email and password.');
            return;
        }

        setLoading(true);

        try {
            await loginWithEmail(formData.email, formData.password);
            // AuthContext handles redirect to dashboard
        } catch (err) {
            if (err.message.includes('Email not found')) {
                setError('No account uses that email. Create an account instead.');
            } else {
                setError(err.message || 'That email and password don\'t match.');
            }
            setLoading(false);
        }
    };

    return (
        <div className="page">
            <header className="wrap auth-bar">
                <Link to="/" aria-label="CodeDuel home"><Logo /></Link>
            </header>

            <main className="auth-main">
                <h1 className="display auth-title">Log in</h1>
                <p className="auth-sub">Pick up where you left off.</p>

                <form onSubmit={handleSubmit} className="auth-form" noValidate>
                    {error && (
                        <div className="notice notice-error" role="alert">
                            {error}
                        </div>
                    )}

                    <div>
                        <label className="label" htmlFor="email">Email</label>
                        <input
                            className="field"
                            type="email"
                            id="email"
                            name="email"
                            autoComplete="email"
                            value={formData.email}
                            onChange={handleChange}
                            placeholder="you@example.com"
                            required
                            disabled={loading}
                        />
                    </div>

                    <div>
                        <label className="label" htmlFor="password">Password</label>
                        <input
                            className="field"
                            type="password"
                            id="password"
                            name="password"
                            autoComplete="current-password"
                            value={formData.password}
                            onChange={handleChange}
                            required
                            disabled={loading}
                        />
                    </div>

                    <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                        {loading ? 'Logging in…' : 'Log in'}
                    </button>
                </form>

                <div className="auth-or">or</div>

                <button type="button" className="btn btn-ghost btn-block" onClick={loginWithGoogle}>
                    <GoogleIcon />
                    Continue with Google
                </button>

                <p className="auth-switch">
                    New to CodeDuel? <Link to="/signup">Create an account</Link>
                </p>
            </main>
        </div>
    );
}

export default LoginPage;
