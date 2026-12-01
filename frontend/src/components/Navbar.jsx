import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { initialOf } from '../utils/players';
import Logo from './Logo';
import './Navbar.css';

/**
 * Top bar for signed-in pages: logo, who you are, and a way out.
 * Pass children to add page-specific items (the game room adds its room code).
 */
function Navbar({ children, wide = false }) {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        await logout();
        navigate('/');
    };

    return (
        <header className={`navbar ${wide ? 'navbar-wide' : ''} ${children ? 'navbar-in-room' : ''}`}>
            <div className="wrap navbar-inner">
                <Link to="/dashboard" aria-label="CodeDuel dashboard"><Logo /></Link>

                <div className="navbar-right">
                    {children}
                    <span className="navbar-user">
                        <span className="player-tile navbar-tile">{initialOf(user?.username)}</span>
                        <span className="navbar-name">{user?.username}</span>
                    </span>
                    <button type="button" className="btn btn-quiet navbar-logout" onClick={handleLogout}>
                        Log out
                    </button>
                </div>
            </div>
        </header>
    );
}

export default Navbar;
