
const http = require("http");
const { WebSocketServer, WebSocket } = require("ws");

const PORT = process.env.PORT || 10000;
const MAX_PLAYERS = 20;
const MAX_HEALTH = 100;
const DAMAGE_PER_HIT = 25;
const DAMAGE_COOLDOWN = 180;
const MAX_DAMAGE_DISTANCE = 120;

const VALID_SKINS = new Set([
    "noah",
    "kanye",
    "monkey",
    "bart"
]);

const DEFAULT_SKIN = "noah";

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_SERVICE_ROLE_KEY =
    process.env.SUPABASE_SERVICE_ROLE_KEY || "";

const AUTH_TIMEOUT = 10000;

const rooms = new Map();

let nextRoomId = 1;
let nextPlayerId = 1;

const server = http.createServer((req, res) => {
    res.writeHead(200, {
        "Content-Type": "application/json"
    });

    res.end(JSON.stringify({
        status: "online",
        game: "OPEN FRONTIER Multiplayer",
        rooms: rooms.size,
        authenticationConfigured:
            Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY)
    }));
});

const wss = new WebSocketServer({
    server,
    maxPayload: 16 * 1024
});

function send(socket, data) {
    if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(data));
    }
}

function broadcast(room, data, excludedSocket = null) {
    for (const player of room.players.values()) {
        if (player.socket !== excludedSocket) {
            send(player.socket, data);
        }
    }
}

function normalizeSkinId(skinId) {
    if (
        typeof skinId === "string" &&
        VALID_SKINS.has(skinId)
    ) {
        return skinId;
    }

    return DEFAULT_SKIN;
}

async function supabaseRequest(path, options = {}) {
    const response = await fetch(`${SUPABASE_URL}${path}`, {
        ...options,
        headers: {
            apikey: SUPABASE_SERVICE_ROLE_KEY,
            ...options.headers
        }
    });

    const text = await response.text();

    let data = null;

    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        data = text;
    }

    if (!response.ok) {
        throw new Error(
            `Supabase error ${response.status}: ${text}`
        );
    }

    return data;
}

async function verifyAccount(accessToken) {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
        throw new Error("Supabase server configuration ontbreekt.");
    }

    if (
        typeof accessToken !== "string" ||
        accessToken.length < 20 ||
        accessToken.length > 10000
    ) {
        throw new Error("Ongeldig toegangstoken.");
    }

    const response = await fetch(
        `${SUPABASE_URL}/auth/v1/user`,
        {
            headers: {
                apikey: SUPABASE_SERVICE_ROLE_KEY,
                Authorization: `Bearer ${accessToken}`
            }
        }
    );

    if (!response.ok) {
        throw new Error("Supabase heeft het account niet goedgekeurd.");
    }

    const user = await response.json();

    if (!user || typeof user.id !== "string") {
        throw new Error("Account kon niet worden gecontroleerd.");
    }

    return user;
}

function createUsername(user) {
    const metadata = user.user_metadata || {};

    const original =
        metadata.full_name ||
        metadata.name ||
        user.email?.split("@")[0] ||
        "Player";

    const base = String(original)
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9_]/g, "")
        .slice(0, 15) || "Player";

    const suffix = user.id.replace(/-/g, "").slice(0, 8);

    return `${base}_${suffix}`;
}

async function getOrCreateProfile(user) {
    const profilePath =
        `/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}` +
        `&select=id,username,coins,xp,level&limit=1`;

    const existing = await supabaseRequest(profilePath, {
        headers: {
            Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
        }
    });

    if (Array.isArray(existing) && existing.length > 0) {
        return existing[0];
    }

    const profile = {
        id: user.id,
        username: createUsername(user),
        coins: 0,
        xp: 0,
        level: 1
    };

    const created = await supabaseRequest(
        "/rest/v1/profiles",
        {
            method: "POST",
            headers: {
                Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
                "Content-Type": "application/json",
                Prefer: "return=representation"
            },
            body: JSON.stringify(profile)
        }
    );

    if (!Array.isArray(created) || !created[0]) {
        throw new Error("Profiel kon niet worden aangemaakt.");
    }

    return created[0];
}

function findRoom() {
    for (const room of rooms.values()) {
        if (room.players.size < MAX_PLAYERS) {
            return room;
        }
    }

    const room = {
        id: `room-${nextRoomId++}`,
        players: new Map()
    };

    rooms.set(room.id, room);

    console.log("Nieuwe room:", room.id);

    return room;
}

function removePlayer(socket) {
    const room = socket.room;

    if (!room || !socket.playerId) return;

    const playerId = socket.playerId;

    room.players.delete(playerId);

    broadcast(room, {
        type: "player-left",
        id: playerId
    });

    console.log(`Speler ${playerId} heeft ${room.id} verlaten.`);

    if (room.players.size === 0) {
        rooms.delete(room.id);
        console.log("Room verwijderd:", room.id);
    }

    socket.room = null;
    socket.playerId = null;
}

function joinRoom(socket, user, profile, skinId) {
    const room = findRoom();
    const playerId = `player-${nextPlayerId++}`;

    socket.room = room;
    socket.playerId = playerId;
    socket.accountId = user.id;

    const existingPlayers = [];

    for (const player of room.players.values()) {
        existingPlayers.push({
            id: player.id,
            username: player.username,
            skinId: player.skinId,
            x: player.x,
            y: player.y,
            z: player.z,
            yaw: player.yaw,
            pitch: player.pitch,
            health: player.health,
            alive: player.alive
        });
    }

    const player = {
        id: playerId,
        accountId: user.id,
        username: profile.username,
        socket,

        skinId: normalizeSkinId(skinId),

        x: 0,
        y: 1.7,
        z: 0,

        yaw: 0,
        pitch: 0,

        health: MAX_HEALTH,
        alive: true,

        lastDamageAt: 0
    };

    room.players.set(playerId, player);

    send(socket, {
        type: "welcome",
        id: playerId,
        roomId: room.id,
        maxPlayers: MAX_PLAYERS,
        health: player.health,
        alive: player.alive,
        skinId: player.skinId,
        username: profile.username,
        profile: {
            username: profile.username,
            coins: profile.coins,
            xp: profile.xp,
            level: profile.level
        },
        players: existingPlayers
    });

    broadcast(room, {
        type: "player-joined",
        id: playerId,
        username: profile.username,
        skinId: player.skinId,
        x: player.x,
        y: player.y,
        z: player.z,
        yaw: player.yaw,
        pitch: player.pitch,
        health: player.health,
        alive: player.alive
    }, socket);

    console.log(
        `${profile.username} (${playerId}) is verbonden met ` +
        `${room.id} (${room.players.size}/${MAX_PLAYERS}) ` +
        `[skin: ${player.skinId}]`
    );
}

wss.on("connection", (socket) => {
    socket.authenticated = false;
    socket.authenticating = false;
    socket.room = null;
    socket.playerId = null;

    const authTimer = setTimeout(() => {
        if (!socket.authenticated) {
            socket.close(4401, "Authenticatie vereist");
        }
    }, AUTH_TIMEOUT);

    socket.on("message", async (rawMessage) => {
        let data;

        try {
            data = JSON.parse(rawMessage.toString());
        } catch {
            return;
        }

        // AUTHENTICATIE
        if (!socket.authenticated) {
            if (
                data.type !== "authenticate" ||
                socket.authenticating
            ) {
                socket.close(4401, "Eerst inloggen");
                return;
            }

            socket.authenticating = true;

            try {
                const user = await verifyAccount(data.accessToken);
                const profile = await getOrCreateProfile(user);

                if (socket.readyState !== WebSocket.OPEN) return;

                socket.authenticated = true;
                clearTimeout(authTimer);

                const skinId = normalizeSkinId(data.skinId);

                joinRoom(socket, user, profile, skinId);
            } catch (error) {
                console.error("Login mislukt:", error.message);

                send(socket, {
                    type: "auth-error",
                    message: "Inloggen mislukt. Probeer opnieuw."
                });

                socket.close(4401, "Login mislukt");
            }

            return;
        }

        const room = socket.room;
        const playerId = socket.playerId;

        if (!room || !playerId) return;

        const currentPlayer = room.players.get(playerId);

        if (!currentPlayer) return;

        // SKIN SELECTIE
        if (data.type === "skin-select") {
            const newSkinId = normalizeSkinId(data.skinId);

            if (newSkinId === currentPlayer.skinId) return;

            currentPlayer.skinId = newSkinId;

            broadcast(room, {
                type: "player-skin-changed",
                id: playerId,
                skinId: newSkinId
            });

            console.log(
                `${currentPlayer.username} heeft skin veranderd naar ${newSkinId}`
            );

            return;
        }

        // MOVEMENT
        if (data.type === "move") {
            if (!currentPlayer.alive) return;

            const values = [
                data.x,
                data.y,
                data.z,
                data.yaw,
                data.pitch
            ];

            if (!values.every(Number.isFinite)) return;

            currentPlayer.x = Math.max(
                -500,
                Math.min(500, data.x)
            );

            currentPlayer.y = Math.max(
                -100,
                Math.min(100, data.y)
            );

            currentPlayer.z = Math.max(
                -500,
                Math.min(500, data.z)
            );

            currentPlayer.yaw = data.yaw;

            currentPlayer.pitch = Math.max(
                -Math.PI / 2,
                Math.min(Math.PI / 2, data.pitch)
            );

            broadcast(room, {
                type: "player-moved",
                id: playerId,
                x: currentPlayer.x,
                y: currentPlayer.y,
                z: currentPlayer.z,
                yaw: currentPlayer.yaw,
                pitch: currentPlayer.pitch
            }, socket);

            return;
        }

        // SHOOTING EVENT
        if (data.type === "shot") {
            if (!currentPlayer.alive) return;

            broadcast(room, {
                type: "player-shot",
                id: playerId
            }, socket);

            return;
        }

        // DAMAGE
        if (data.type === "damage") {
            if (!currentPlayer.alive) return;
            if (typeof data.targetId !== "string") return;

            const target = room.players.get(data.targetId);

            if (!target) return;
            if (target.id === playerId) return;
            if (!target.alive) return;

            const now = Date.now();

            if (
                now - currentPlayer.lastDamageAt <
                DAMAGE_COOLDOWN
            ) {
                return;
            }

            const dx = currentPlayer.x - target.x;
            const dy = currentPlayer.y - target.y;
            const dz = currentPlayer.z - target.z;

            const distance = Math.sqrt(
                dx * dx +
                dy * dy +
                dz * dz
            );

            if (distance > MAX_DAMAGE_DISTANCE) return;

            currentPlayer.lastDamageAt = now;

            target.health = Math.max(
                0,
                target.health - DAMAGE_PER_HIT
            );

            broadcast(room, {
                type: "player-damaged",
                id: target.id,
                damage: DAMAGE_PER_HIT,
                health: target.health,
                maxHealth: MAX_HEALTH
            });

            broadcast(room, {
                type: "player-health",
                id: target.id,
                health: target.health,
                maxHealth: MAX_HEALTH
            });

            console.log(
                `${playerId} raakte ${target.id}. HP: ${target.health}`
            );

            if (target.health <= 0) {
                target.alive = false;

                broadcast(room, {
                    type: "player-died",
                    id: target.id
                });

                console.log(`${target.id} is uitgeschakeld.`);
            }

            return;
        }
    });

    socket.on("close", () => {
        clearTimeout(authTimer);
        removePlayer(socket);
    });

    socket.on("error", () => {
        clearTimeout(authTimer);
        removePlayer(socket);
    });
});

server.listen(PORT, "0.0.0.0", () => {
    console.log(
        `OPEN FRONTIER Multiplayer draait op poort ${PORT}`
    );
});
