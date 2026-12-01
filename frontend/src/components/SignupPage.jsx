import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Logo from './Logo';
import GoogleIcon from './GoogleIcon';
import './AuthPage.css';

/**
 * Signup page: email and password registration, or Google sign-in.
 */
function SignupPage() {
    const { registerWithEmail, loginWithGoogle } = useAuth();

    const [formData, setFormData] = useState({
        email: '',
        password: '',
        confirmPassword: ''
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

        // Client-side validation
        if (!formData.email || !formData.password) {
            setError('Enter an email and a password.');
            return;
        }

        if (formData.password.length < 8) {
            setError('Use at least 8 characters for your password.');
            return;
        }

        if (formData.password !== formData.confirmPassword) {
            setError('The two passwords don\'t match.');
            return;
        }

        setLoading(true);

        try {
            await registerWithEmail(
                formData.email,
                formData.password
            );
            // AuthContext handles redirect to dashboard
        } catch (err) {
            setError(err.message || 'We couldn\'t create your account. Try again.');
            setLoading(false);
        }
    };

    return (
        <div className="page">
            <header className="wrap auth-bar">
                <Link to="/" aria-label="CodeDuel home"><Logo /></Link>
            </header>

            <main className="auth-main">
                <h1 className="display auth-title">Create your account</h1>
                <p className="auth-sub">It takes a minute, then you can open your first room.</p>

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
                        <p className="hint">Your username is the part before the @.</p>
                    </div>

                    <div>
                        <label className="label" htmlFor="password">Password</label>
                        <input
                            className="field"
                            type="password"
                            id="password"
                            name="password"
                            autoComplete="new-password"
                            value={formData.password}
                            onChange={handleChange}
                            required
                            disabled={loading}
                        />
                        <p className="hint">At least 8 characters.</p>
                    </div>

                    <div>
                        <label className="label" htmlFor="confirmPassword">Confirm password</label>
                        <input
                            className="field"
                            type="password"
                            id="confirmPassword"
                            name="confirmPassword"
                            autoComplete="new-password"
                            value={formData.confirmPassword}
                            onChange={handleChange}
                            required
                            disabled={loading}
                        />
                    </div>

                    <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                        {loading ? 'Creating account…' : 'Create account'}
                    </button>
                </form>

                <div className="auth-or">or</div>

                <button type="button" className="btn btn-ghost btn-block" onClick={loginWithGoogle}>
                    <GoogleIcon />
                    Continue with Google
                </button>

                <p className="auth-switch">
                    Already have an account? <Link to="/login">Log in</Link>
                </p>
            </main>
        </div>
    );
}

export default SignupPage;
