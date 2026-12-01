import React, { Component } from 'react';

/**
 * Error Boundary Component
 * Catches JavaScript errors anywhere in the child component tree
 */
class ErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null, errorInfo: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true };
    }

    componentDidCatch(error, errorInfo) {
        // Log error to console in development
        if (import.meta.env.DEV) {
            console.error('Error caught by boundary:', error, errorInfo);
        }

        // In production, you would send this to an error reporting service
        // Example: Sentry.captureException(error, { extra: errorInfo });

        this.setState({
            error,
            errorInfo
        });
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="wrap" style={{ paddingTop: 96, paddingBottom: 96, maxWidth: 640 }}>
                    <h1 className="display" style={{ fontSize: '3rem' }}>Something broke on this page</h1>
                    <p style={{ marginTop: 14, color: 'var(--ink-2)' }}>
                        The page hit an error it couldn't recover from. Going back to the start usually
                        clears it. If you were in a room, rejoin with the same code.
                    </p>
                    <button
                        type="button"
                        className="btn btn-primary"
                        style={{ marginTop: 24 }}
                        onClick={() => window.location.href = '/'}
                    >
                        Go to the home page
                    </button>
                    {import.meta.env.DEV && this.state.error && (
                        <details style={{ marginTop: 32 }}>
                            <summary style={{ cursor: 'pointer', color: 'var(--ink-2)' }}>
                                Error details (development only)
                            </summary>
                            <pre style={{
                                background: 'var(--surface)',
                                border: '1px solid var(--line)',
                                padding: 16,
                                borderRadius: 10,
                                overflow: 'auto',
                                fontSize: '0.875rem',
                                marginTop: 12
                            }}>
                                {this.state.error.toString()}
                                {this.state.errorInfo && this.state.errorInfo.componentStack}
                            </pre>
                        </details>
                    )}
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
