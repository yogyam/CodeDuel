/**
 * Helpers for showing the players in a room consistently.
 *
 * The server sends players in no particular order, so we sort them (host first,
 * then by username) and give each one a stable colour: blue for the host, red
 * for the first challenger, then violet and teal for anyone else who joins.
 */

const CHALLENGER_COLORS = ['var(--red)', 'var(--violet)', 'var(--teal)', 'var(--wait)'];

export function orderPlayers(users = []) {
    return [...users].sort((a, b) => {
        if (a.host !== b.host) return a.host ? -1 : 1;
        return (a.username || '').localeCompare(b.username || '');
    });
}

export function withColors(users = []) {
    let challengerIndex = 0;
    return orderPlayers(users).map((user) => {
        if (user.host) return { ...user, color: 'var(--blue)' };
        const color = CHALLENGER_COLORS[challengerIndex % CHALLENGER_COLORS.length];
        challengerIndex += 1;
        return { ...user, color };
    });
}

export function initialOf(username) {
    return (username || '?').charAt(0).toUpperCase();
}

/**
 * The server reports a judged submission as "Tests passed: 8/12".
 * Returns { passed, total } when the message has that shape, otherwise null.
 */
export function parseTestProgress(message) {
    const match = /Tests passed:\s*(\d+)\s*\/\s*(\d+)/i.exec(message || '');
    if (!match) return null;
    return { passed: Number(match[1]), total: Number(match[2]) };
}
