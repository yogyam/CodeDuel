import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import apiService from '../services/apiService';
import Navbar from './Navbar';
import './Dashboard.css';

// Room IDs are six characters, uppercase letters and digits
const ROOM_ID_REGEX = /^[A-Z0-9]{6}$/;

/**
 * Dashboard: the signed-in home page. Open a new room or join one by code.
 */
function Dashboard() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [roomId, setRoomId] = useState('');
    const [creating, setCreating] = useState(false);
    const [joining, setJoining] = useState(false);
    const [createError, setCreateError] = useState('');
    const [joinError, setJoinError] = useState('');

    const handle = user?.username;
    const busy = creating || joining;

    const handleCreateRoom = async () => {
        setCreateError('');
        setCreating(true);

        try {
            const response = await apiService.createRoom(handle);
            navigate(`/game/${response.roomId}`);
        } catch (err) {
            console.error('Error creating room:', err);
            setCreateError('The room couldn\'t be created. Check your connection and try again.');
            setCreating(false);
        }
    };

    const handleJoinRoom = async (e) => {
        e.preventDefault();
        setJoinError('');

        if (!ROOM_ID_REGEX.test(roomId)) {
            setJoinError('Room codes are 6 letters and numbers, like 7C4E1A.');
            return;
        }

        setJoining(true);

        try {
            // Verify the room exists before navigating to it
            await apiService.getRoomInfo(roomId);
            navigate(`/game/${roomId}`);
        } catch (err) {
            console.error('Error joining room:', err);
            setJoinError('No open room has that code. Check it with whoever sent it.');
            setJoining(false);
        }
    };

    return (
        <div className="page">
            <Navbar />

            <main className="wrap dashboard">
                <h1 className="display dashboard-title">Start a duel</h1>
                <p className="dashboard-sub">
                    Open a room and send the code to a friend, or join theirs.
                </p>

                <div className="dashboard-actions">
                    <section className="panel action action-create" aria-labelledby="create-title">
                        <h2 id="create-title" className="action-title">Open a room</h2>
                        <p className="action-body">
                            You host the round, so you choose the topic and difficulty.
                        </p>
                        {createError && (
                            <div className="notice notice-error" role="alert">{createError}</div>
                        )}
                        <button
                            type="button"
                            className="btn btn-primary"
                            onClick={handleCreateRoom}
                            disabled={busy}
                        >
                            {creating ? 'Creating room…' : 'Create room'}
                        </button>
                    </section>

                    <section className="panel action action-join" aria-labelledby="join-title">
                        <h2 id="join-title" className="action-title">Join a room</h2>
                        <form onSubmit={handleJoinRoom} className="join-form" noValidate>
                            <div>
                                <label className="label" htmlFor="room-code">Room code</label>
                                <input
                                    id="room-code"
                                    className="field room-code-field"
                                    type="text"
                                    inputMode="text"
                                    autoComplete="off"
                                    spellCheck="false"
                                    maxLength={6}
                                    placeholder="7C4E1A"
                                    value={roomId}
                                    onChange={(e) => {
                                        setRoomId(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                                        setJoinError('');
                                    }}
                                    disabled={busy}
                                />
                            </div>
                            {joinError && (
                                <div className="notice notice-error" role="alert">{joinError}</div>
                            )}
                            <button type="submit" className="btn btn-ghost" disabled={busy}>
                                {joining ? 'Joining…' : 'Join room'}
                            </button>
                        </form>
                    </section>
                </div>

                <section className="dashboard-rules" aria-labelledby="rules-title">
                    <h2 id="rules-title" className="rules-title">How a round works</h2>
                    <ol className="rules">
                        <li>The host picks a topic and difficulty, then one of three generated problems.</li>
                        <li>Everyone in the room gets the same statement at the same moment.</li>
                        <li>Submit as often as you like. The first solution to pass every test wins.</li>
                    </ol>
                </section>
            </main>
        </div>
    );
}

export default Dashboard;
