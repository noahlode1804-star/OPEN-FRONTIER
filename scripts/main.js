import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';

import { createWorld } from './world.js';
import { createWeapon, createRemoteWeapon } from './weapon.js';
import { createDefaultSkin } from '../skins/player.js';

const MULTIPLAYER_URL = 'wss://noah-gamemultiplayer.onrender.com';

const VALID_SKIN_IDS = new Set([
    'noah',
    'kanye',
    'monkey',
    'bart'
]);

function getSelectedSkinId() {
    try {
        const skinId = localStorage.getItem('openFrontierSkin');

        return VALID_SKIN_IDS.has(skinId)
            ? skinId
            : 'noah';
    } catch {
        return 'noah';
    }
}

export function startGame(session) {
    if (!session || typeof session.access_token !== 'string' || !session.access_token) {
        throw new Error('Je moet ingelogd zijn om OPEN FRONTIER te spelen.');
    }

    const selectedSkinId = getSelectedSkinId();

    const scene = new THREE.Scene();

    // ===== FORTNITE-STIJL LUCHT + FOG =====
    scene.background = new THREE.Color(0x8fc9ff);
    scene.fog = new THREE.FogExp2(0x8fc9ff, 0.00035);

    const camera = new THREE.PerspectiveCamera(
        75, window.innerWidth / window.innerHeight, 0.1, 2600
    );

    const renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance'
    });

    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    // ===== FORTNITE-STIJL TONE MAPPING =====
    renderer.toneMapping = THREE.LinearToneMapping;
    renderer.toneMappingExposure = 1.25;

    document.body.appendChild(renderer.domElement);

    // ===== FORTNITE-STIJL LICHTEN =====
    const sunlight = new THREE.DirectionalLight(0xfff2d6, 3.5);
    sunlight.position.set(-250, 380, 180);
    sunlight.castShadow = true;
    sunlight.shadow.mapSize.set(4096, 4096);
    sunlight.shadow.camera.left = -500;
    sunlight.shadow.camera.right = 500;
    sunlight.shadow.camera.top = 500;
    sunlight.shadow.camera.bottom = -500;
    sunlight.shadow.normalBias = 0.035;
    sunlight.shadow.radius = 4;
    scene.add(sunlight);

    scene.add(new THREE.HemisphereLight(0xcfeaff, 0x6a8c4a, 2.2));

    const fillLight = new THREE.DirectionalLight(0x9cc8ff, 1.0);
    fillLight.position.set(200, 120, -180);
    scene.add(fillLight);

    // WORLD
    const worldData = createWorld(scene, renderer);
    const worldLimit = worldData.worldSize / 2 - 20;

    // PLAYER
    const player = new THREE.Object3D();
    player.position.set(0, 1.7, 40);
    scene.add(player);
    player.add(camera);

    // MULTIPLAYER STATUS
    const multiplayerStatus = document.createElement('div');
    multiplayerStatus.id = 'noah-multiplayer-status';

    multiplayerStatus.style.cssText = `
        position: fixed;
        left: 22px;
        top: 22px;
        z-index: 20;
        padding: 10px 15px;
        color: white;
        background: rgba(5, 15, 28, 0.85);
        border: 1px solid #35d9ff;
        box-shadow: 0 0 15px #168cff44;
        font: bold 11px Arial;
        letter-spacing: 1px;
        pointer-events: none;
    `;

    multiplayerStatus.textContent = 'MULTIPLAYER: CONNECTING...';
    document.body.appendChild(multiplayerStatus);

    let multiplayerSocket = null;
    let myPlayerId = null;
    let currentRoomId = null;
    let multiplayerConnected = false;
    let networkSendTimer = 0;

    const remotePlayers = new Map();

    function updateMultiplayerStatus(text, color = '#35d9ff') {
        multiplayerStatus.textContent = text;
        multiplayerStatus.style.borderColor = color;
        multiplayerStatus.style.color = color;
    }

    // HEALTH SYSTEM
    const MAX_HEALTH = 100;

    let health = MAX_HEALTH;
    let dead = false;
    const matchStartedAt = performance.now();

    const healthStyle = document.createElement('style');

    healthStyle.textContent = `
        #noah-health-container {
            position: fixed;
            left: 22px;
            bottom: 28px;
            width: 260px;
            z-index: 30;
            pointer-events: none;
            font-family: Arial, Helvetica, sans-serif;
        }

        #noah-health-label {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 8px;
            color: white;
            font-size: 11px;
            font-weight: 900;
            letter-spacing: 3px;
            text-shadow: 0 2px 5px #000;
        }

        #noah-health-value {
            color: #50e3a4;
            font-size: 15px;
            letter-spacing: 1px;
        }

        #noah-health-background {
            width: 100%;
            height: 13px;
            overflow: hidden;
            background: #071421dd;
            border: 1px solid #ffffff66;
            box-shadow: 0 0 15px #0008;
        }

        #noah-health-fill {
            width: 100%;
            height: 100%;
            background: linear-gradient(90deg, #168cff, #35d9ff);
            transition: width 0.2s ease, background 0.2s ease;
            box-shadow: 0 0 12px #35d9ff88;
        }

        #noah-death-screen {
            position: fixed;
            inset: 0;
            z-index: 2000000;
            display: none;
            align-items: center;
            justify-content: center;
            padding: 24px;
            overflow: hidden;
            background:
                radial-gradient(ellipse at 50% 42%, #8d172533 0%, transparent 48%),
                linear-gradient(135deg, #050911f5 0%, #100b14f7 55%, #050911f7 100%);
            backdrop-filter: blur(10px);
            font-family: Arial, Helvetica, sans-serif;
            box-sizing: border-box;
        }

        #noah-death-screen::before,
        #noah-death-screen::after {
            content: "";
            position: absolute;
            width: 70vw;
            height: 1px;
            background: linear-gradient(90deg, transparent, #ff405766, transparent);
            transform: rotate(-24deg);
            pointer-events: none;
        }

        #noah-death-screen::before { top: 18%; left: -15%; }
        #noah-death-screen::after { right: -15%; bottom: 18%; }

        #noah-death-screen.visible {
            display: flex;
            animation: noah-death-fade-in 0.45s ease both;
        }

        #noah-death-card {
            position: relative;
            z-index: 1;
            width: min(620px, 100%);
            padding: clamp(26px, 5vw, 48px);
            text-align: center;
            background: linear-gradient(145deg, #111b2beF, #080d17f5);
            border: 1px solid #ff536044;
            box-shadow: 0 25px 100px #000b, 0 0 65px #ff263c16;
            clip-path: polygon(0 0, calc(100% - 22px) 0, 100% 22px, 100% 100%, 22px 100%, 0 calc(100% - 22px));
            animation: noah-death-card-in 0.55s cubic-bezier(.16,1,.3,1) both;
        }

        #noah-death-brand {
            display: flex;
            justify-content: center;
            align-items: center;
            gap: 10px;
            margin-bottom: 34px;
            color: #a9bdd2;
            font-size: 10px;
            font-weight: 900;
            letter-spacing: 5px;
        }

        #noah-death-brand-mark {
            width: 8px;
            height: 8px;
            background: #ff4057;
            box-shadow: 0 0 15px #ff4057;
            transform: rotate(45deg);
        }

        #noah-death-kicker {
            margin-bottom: 12px;
            color: #ff6576;
            font-size: 10px;
            font-weight: 900;
            letter-spacing: 6px;
        }

        #noah-death-title {
            margin: 0;
            color: #fff;
            font-size: clamp(48px, 10vw, 88px);
            line-height: 0.95;
            font-weight: 1000;
            letter-spacing: clamp(2px, 0.8vw, 8px);
            text-align: center;
            text-shadow: 0 0 35px #ff263c55;
        }

        #noah-death-title span { color: #ff4057; }

        #noah-death-subtitle {
            margin: 18px 0 32px;
            color: #9eb0c5;
            font-size: 11px;
            line-height: 1.7;
            letter-spacing: 3px;
            text-align: center;
        }

        #noah-death-stats {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            margin: 0 0 30px;
            border-top: 1px solid #ffffff18;
            border-bottom: 1px solid #ffffff18;
        }

        .noah-death-stat {
            min-width: 0;
            padding: 18px 8px;
        }

        .noah-death-stat + .noah-death-stat {
            border-left: 1px solid #ffffff18;
        }

        .noah-death-stat-label {
            display: block;
            margin-bottom: 9px;
            color: #71869e;
            font-size: 8px;
            font-weight: 900;
            letter-spacing: 2px;
        }

        .noah-death-stat-value {
            display: block;
            overflow: hidden;
            color: #f2f7ff;
            font-size: clamp(14px, 2.5vw, 19px);
            font-weight: 900;
            letter-spacing: 1px;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        #noah-death-stat-health { color: #ff6478; }

        #noah-back-lobby {
            width: min(100%, 360px);
            min-height: 58px;
            padding: 17px 24px;
            color: white;
            background: linear-gradient(100deg, #b51f39, #ed354e);
            border: 1px solid #ff7180;
            box-shadow: 0 8px 30px #ed354e33;
            cursor: pointer;
            font-size: 11px;
            font-weight: 900;
            letter-spacing: 3px;
            transition: transform 0.2s ease, box-shadow 0.2s ease, filter 0.2s ease;
        }

        #noah-back-lobby:hover {
            filter: brightness(1.15);
            box-shadow: 0 10px 38px #ed354e66;
            transform: translateY(-3px);
        }

        #noah-back-lobby:active { transform: translateY(0); }

        #noah-death-footer {
            margin-top: 22px;
            color: #53677d;
            font-size: 8px;
            font-weight: 700;
            letter-spacing: 3px;
        }

        @keyframes noah-death-fade-in {
            from { opacity: 0; }
            to { opacity: 1; }
        }

        @keyframes noah-death-card-in {
            from { opacity: 0; transform: translateY(22px) scale(0.97); }
            to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @media (max-width: 600px) {
            #noah-health-container {
                left: 12px;
                bottom: 18px;
                width: 190px;
            }

            #noah-death-stats { grid-template-columns: 1fr; }
            .noah-death-stat { padding: 12px 8px; }
            .noah-death-stat + .noah-death-stat {
                border-left: 0;
                border-top: 1px solid #ffffff18;
            }
            #noah-death-brand { margin-bottom: 25px; }
            #noah-death-subtitle { margin-bottom: 22px; }
        }

        @media (prefers-reduced-motion: reduce) {
            #noah-death-screen.visible,
            #noah-death-card { animation: none; }
        }

        @media (max-width: 600px) {
            #noah-health-container {
                left: 12px;
                bottom: 18px;
                width: 190px;
            }

            #noah-death-title {
                letter-spacing: 3px;
            }
        }
    `;

    document.head.appendChild(healthStyle);

    const healthContainer = document.createElement('div');
    healthContainer.id = 'noah-health-container';

    healthContainer.innerHTML = `
        <div id="noah-health-label">
            <span>HEALTH</span>
            <span id="noah-health-value">100 HP</span>
        </div>
        <div id="noah-health-background">
            <div id="noah-health-fill"></div>
        </div>
    `;

    document.body.appendChild(healthContainer);

    const healthFill = document.getElementById('noah-health-fill');
    const healthValue = document.getElementById('noah-health-value');

    function updateHealth(value) {
        health = THREE.MathUtils.clamp(value, 0, MAX_HEALTH);

        healthFill.style.width = `${health}%`;
        healthValue.textContent = `${health} HP`;

        if (health > 60) {
            healthFill.style.background =
                'linear-gradient(90deg, #168cff, #35d9ff)';
            healthValue.style.color = '#50e3a4';
        } else if (health > 30) {
            healthFill.style.background =
                'linear-gradient(90deg, #ff9f35, #ffce55)';
            healthValue.style.color = '#ffce55';
        } else {
            healthFill.style.background =
                'linear-gradient(90deg, #d9273e, #ff5268)';
            healthValue.style.color = '#ff5268';
        }
    }

    const deathScreen = document.createElement('div');
    deathScreen.id = 'noah-death-screen';

    deathScreen.innerHTML = `
        <div id="noah-death-card">
            <div id="noah-death-brand">
                <span id="noah-death-brand-mark"></span>
                <span>OPEN FRONTIER</span>
            </div>

            <div id="noah-death-kicker">MATCH OVER</div>
            <h1 id="noah-death-title">ELIMIN<span>ATED</span></h1>
            <div id="noah-death-subtitle">
                YOU HAVE BEEN ELIMINATED<br>
                BETTER LUCK NEXT TIME.
            </div>

            <div id="noah-death-stats">
                <div class="noah-death-stat">
                    <span class="noah-death-stat-label">SURVIVAL TIME</span>
                    <span class="noah-death-stat-value" id="noah-death-time">00:00</span>
                </div>
                <div class="noah-death-stat">
                    <span class="noah-death-stat-label">ROOM</span>
                    <span class="noah-death-stat-value" id="noah-death-room">---</span>
                </div>
                <div class="noah-death-stat">
                    <span class="noah-death-stat-label">FINAL HEALTH</span>
                    <span class="noah-death-stat-value" id="noah-death-stat-health">0 HP</span>
                </div>
            </div>

            <button id="noah-back-lobby">RETURN TO LOBBY</button>
            <div id="noah-death-footer">OPEN FRONTIER • SEE YOU NEXT MATCH</div>
        </div>
    `;

    document.body.appendChild(deathScreen);

    function showDeathScreen() {
        if (dead) return;

        dead = true;
        paused = true;

        for (const key in keys) {
            keys[key] = false;
        }

        const elapsedSeconds = Math.max(
            0,
            Math.floor((performance.now() - matchStartedAt) / 1000)
        );
        const minutes = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
        const seconds = String(elapsedSeconds % 60).padStart(2, '0');

        document.getElementById('noah-death-time').textContent =
            `${minutes}:${seconds}`;
        document.getElementById('noah-death-room').textContent =
            currentRoomId || 'SOLO';
        document.getElementById('noah-death-stat-health').textContent =
            `${Math.round(health)} HP`;

        deathScreen.classList.add('visible');

        if (document.pointerLockElement) {
            document.exitPointerLock();
        }
    }

    document.getElementById('noah-back-lobby')
        .addEventListener('click', () => {
            if (multiplayerSocket) multiplayerSocket.close();
            window.location.reload();
        });

    updateHealth(MAX_HEALTH);

    // DAMAGE NUMBERS
    const damageNumbers = [];

    const damageNumberStyle = document.createElement('style');
    damageNumberStyle.textContent = `
        .noah-damage-number {
            position: fixed;
            z-index: 100000;
            color: #ff5268;
            font-family: Arial, Helvetica, sans-serif;
            font-size: 23px;
            font-weight: 1000;
            letter-spacing: 1px;
            text-shadow:
                0 2px 3px #000,
                0 0 12px #ff263c99;
            pointer-events: none;
            white-space: nowrap;
            will-change: transform, opacity;
        }
    `;
    document.head.appendChild(damageNumberStyle);

    function showDamageNumber(targetId, amount) {
        const element = document.createElement('div');
        element.className = 'noah-damage-number';
        element.textContent = `-${amount} HP`;
        document.body.appendChild(element);

        damageNumbers.push({
            targetId,
            element,
            createdAt: performance.now(),
            duration: 2500
        });
    }

    function updateDamageNumbers(now) {
        for (let i = damageNumbers.length - 1; i >= 0; i--) {
            const item = damageNumbers[i];
            const elapsed = now - item.createdAt;
            const progress = elapsed / item.duration;

            if (progress >= 1) {
                item.element.remove();
                damageNumbers.splice(i, 1);
                continue;
            }

            let position;

            if (item.targetId === myPlayerId) {
                position = player.position.clone();
                position.y += 2.4;
            } else {
                const remote = remotePlayers.get(item.targetId);

                if (!remote) {
                    item.element.remove();
                    damageNumbers.splice(i, 1);
                    continue;
                }

                position = remote.character.position.clone();
                position.y += 2.4;
            }

            position.y += progress * 0.8;
            position.project(camera);

            if (position.z < -1 || position.z > 1) {
                item.element.style.display = 'none';
                continue;
            }

            item.element.style.display = 'block';
            item.element.style.left =
                `${(position.x * 0.5 + 0.5) * window.innerWidth}px`;
            item.element.style.top =
                `${(-position.y * 0.5 + 0.5) * window.innerHeight}px`;

            item.element.style.opacity = String(1 - progress);
            item.element.style.transform =
                `translate(-50%, -50%) translateY(${-progress * 35}px) scale(${1 + progress * 0.15})`;
        }
    }

    // REMOTE PLAYER MODEL
    function createRemotePlayer(id, skinId = 'noah') {
        if (remotePlayers.has(id)) {
            return remotePlayers.get(id);
        }

        const colors = [
            0x35d9ff,
            0xffb347,
            0x8b7bff,
            0x50e3a4,
            0xff6b91,
            0xffdf55
        ];

        const colorIndex = Math.abs(
            [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0)
        ) % colors.length;

        const playerColor = colors[colorIndex];

        const character = createDefaultSkin(THREE, playerColor);
        const remoteWeapon = createRemoteWeapon(character);

        scene.add(character);

        const remote = {
            id,
            skinId: VALID_SKIN_IDS.has(skinId) ? skinId : 'noah',
            character,
            weapon: remoteWeapon,
            targetPosition: new THREE.Vector3(0, 0, 0),
            targetYaw: 0,
            health: MAX_HEALTH,
            alive: true,
            flashUntil: 0,
            deathStartedAt: 0,
            deathStartY: 0,
            deathStartRotation: 0
        };

        remotePlayers.set(id, remote);

        return remote;
    }

    function updateRemotePlayer(id, data) {
        const remote = remotePlayers.get(id) ||
            createRemotePlayer(id, data.skinId);

        if (VALID_SKIN_IDS.has(data.skinId)) {
            remote.skinId = data.skinId;
        }

        if (!remote.alive) return;

        remote.targetPosition.set(
            data.x,
            data.y - 1.7,
            data.z
        );

        remote.targetYaw = data.yaw || 0;

        if (Number.isFinite(data.health)) {
            remote.health = data.health;
        }

        if (data.alive === false) {
            remote.alive = false;
            remote.deathStartedAt = performance.now();
            remote.deathStartY = remote.character.position.y;
            remote.deathStartRotation = remote.character.rotation.z;
        }
    }

    function startRemoteDeath(remote) {
        if (!remote || !remote.alive) return;

        remote.alive = false;
        remote.deathStartedAt = performance.now();
        remote.deathStartY = remote.character.position.y;
        remote.deathStartRotation = remote.character.rotation.z;

        if (remote.weapon?.userData?.muzzleFlash) {
            remote.weapon.userData.muzzleFlash.visible = false;
        }
    }

    function removeRemotePlayer(id) {
        const remote = remotePlayers.get(id);
        if (!remote) return;

        scene.remove(remote.character);

        remote.character.traverse(object => {
            if (object.isMesh) {
                object.geometry.dispose();

                if (Array.isArray(object.material)) {
                    object.material.forEach(material => material.dispose());
                } else {
                    object.material.dispose();
                }
            }
        });

        remotePlayers.delete(id);
    }

    // MULTIPLAYER CONNECTION
    function connectMultiplayer() {
        try {
            multiplayerSocket = new WebSocket(MULTIPLAYER_URL);

            multiplayerSocket.addEventListener('open', () => {
                console.log('Connected to OPEN FRONTIER Multiplayer');

                updateMultiplayerStatus('MULTIPLAYER: AUTHENTICATING...');

                multiplayerSocket.send(JSON.stringify({
                    type: 'authenticate',
                    accessToken: session.access_token,
                    skinId: selectedSkinId
                }));
            });

            multiplayerSocket.addEventListener('message', event => {
                let data;

                try {
                    data = JSON.parse(event.data);
                } catch {
                    return;
                }

                switch (data.type) {
                    case 'auth-error':
                        multiplayerConnected = false;
                        updateMultiplayerStatus(
                            'MULTIPLAYER: LOGIN FAILED',
                            '#ff6b6b'
                        );
                        console.error(
                            'Multiplayer account authenticatie mislukt:',
                            data.message || data.error || 'Unknown authentication error'
                        );
                        multiplayerSocket.close();
                        break;

                    case 'welcome':
                        myPlayerId = data.id;
                        currentRoomId = data.roomId;
                        multiplayerConnected = true;

                        updateHealth(
                            Number.isFinite(data.health)
                                ? data.health
                                : MAX_HEALTH
                        );

                        for (const otherPlayer of data.players || []) {
                            updateRemotePlayer(otherPlayer.id, otherPlayer);
                        }

                        updateMultiplayerStatus(
                            `ONLINE • ${currentRoomId} • ${remotePlayers.size + 1}/${data.maxPlayers}`,
                            '#50e3a4'
                        );

                        console.log('Multiplayer room:', currentRoomId);
                        console.log('Mijn speler:', myPlayerId);
                        console.log('Mijn skin:', selectedSkinId);
                        break;

                    case 'player-joined':
                        if (data.id !== myPlayerId) {
                            updateRemotePlayer(data.id, data);

                            updateMultiplayerStatus(
                                `ONLINE • ${currentRoomId} • ${remotePlayers.size + 1}/20`,
                                '#50e3a4'
                            );
                        }
                        break;

                    case 'player-moved':
                        if (data.id !== myPlayerId) {
                            updateRemotePlayer(data.id, data);
                        }
                        break;

                    case 'player-skin-changed': {
                        const remote = remotePlayers.get(data.id);

                        if (remote && VALID_SKIN_IDS.has(data.skinId)) {
                            remote.skinId = data.skinId;

                            console.log(
                                `Speler ${data.id} heeft skin ${data.skinId} geselecteerd.`
                            );
                        }

                        break;
                    }

                    case 'player-shot': {
                        const remote = remotePlayers.get(data.id);

                        if (remote && remote.alive) {
                            const flash = remote.weapon?.userData?.muzzleFlash;

                            if (flash) {
                                flash.visible = true;
                                remote.flashUntil = performance.now() + 85;
                            }

                            remote.weapon.rotation.x = -0.18;
                            remote.weapon.position.z -= 0.035;
                        }
                        break;
                    }

                    case 'player-health':
                        if (data.id === myPlayerId) {
                            updateHealth(data.health);
                        } else {
                            const remote = remotePlayers.get(data.id);

                            if (remote) {
                                remote.health = data.health;
                            }
                        }
                        break;

                    case 'player-damaged':
                        if (Number.isFinite(data.health)) {
                            if (data.id === myPlayerId) {
                                updateHealth(data.health);
                            } else {
                                const remote = remotePlayers.get(data.id);

                                if (remote) {
                                    remote.health = data.health;
                                }
                            }
                        }

                        if (Number.isFinite(data.damage) && data.damage > 0) {
                            showDamageNumber(data.id, data.damage);
                        }
                        break;

                    case 'player-died':
                        if (data.id === myPlayerId) {
                            showDeathScreen();
                        } else {
                            startRemoteDeath(remotePlayers.get(data.id));
                        }
                        break;

                    case 'player-left':
                        removeRemotePlayer(data.id);

                        updateMultiplayerStatus(
                            `ONLINE • ${currentRoomId} • ${remotePlayers.size + 1}/20`,
                            '#50e3a4'
                        );
                        break;
                }
            });

            multiplayerSocket.addEventListener('close', () => {
                multiplayerConnected = false;

                updateMultiplayerStatus(
                    'MULTIPLAYER: DISCONNECTED',
                    '#ff6b6b'
                );

                console.log('Multiplayer verbinding gesloten.');

                for (const id of [...remotePlayers.keys()]) {
                    removeRemotePlayer(id);
                }
            });

            multiplayerSocket.addEventListener('error', error => {
                console.error('Multiplayer verbinding fout:', error);

                updateMultiplayerStatus(
                    'MULTIPLAYER: CONNECTION ERROR',
                    '#ff6b6b'
                );
            });

        } catch (error) {
            console.error('Multiplayer kon niet starten:', error);

            updateMultiplayerStatus(
                'MULTIPLAYER: ERROR',
                '#ff6b6b'
            );
        }
    }

    connectMultiplayer();

    // JUMPING
    const groundHeight = 1.7;
    let verticalVelocity = 0;
    let onGround = true;

    const jumpStrength = 13.2;
    const gravity = 43.2;

    // WEAPON
    const weapon = createWeapon(camera);
    const muzzleFlash = weapon.userData.muzzleFlash;
    const muzzlePoint = weapon.userData.muzzlePoint;

    // GAME VARIABLES
    const keys = {};
    let paused = false;
    let ammo = 12;
    let reserveAmmo = 48;
    let lastShot = 0;
    let flashUntil = 0;
    let recoil = 0;
    let reloading = false;

    const maxAmmo = 12;

    const ammoCurrent = document.getElementById('ammo-current');
    const ammoTotal = document.getElementById('ammo-total');

    function updateAmmo() {
        if (ammoCurrent) ammoCurrent.textContent = ammo;
        if (ammoTotal) ammoTotal.textContent = reserveAmmo;
    }

    updateAmmo();

    // MINIMAP
    const mapStyle = document.createElement('style');

    mapStyle.textContent = `
        #noah-minimap {
            position: fixed;
            top: 22px;
            right: 22px;
            width: 220px;
            height: 220px;
            z-index: 8;
            border: 2px solid #55cfff;
            border-radius: 50%;
            overflow: hidden;
            background: #101c20;
            box-shadow: 0 0 22px #168cff66, inset 0 0 20px #000;
            pointer-events: none;
        }

        #noah-minimap canvas {
            width: 100%;
            height: 100%;
            display: block;
        }

        #noah-map-label {
            position: fixed;
            top: 250px;
            right: 22px;
            width: 220px;
            text-align: center;
            color: #d9f5ff;
            font: 900 9px Arial, sans-serif;
            letter-spacing: 3px;
            text-shadow: 0 2px 5px #000;
            z-index: 8;
            pointer-events: none;
        }

        #noah-map-direction {
            position: fixed;
            top: 30px;
            right: 118px;
            color: #fff;
            z-index: 9;
            font: bold 12px Arial;
            pointer-events: none;
        }

        @media (max-width: 600px) {
            #noah-minimap {
                width: 145px;
                height: 145px;
                top: 12px;
                right: 12px;
            }

            #noah-map-label {
                top: 160px;
                right: 12px;
                width: 145px;
                font-size: 7px;
            }

            #noah-map-direction {
                top: 17px;
                right: 75px;
            }
        }
    `;

    document.head.appendChild(mapStyle);

    const mapContainer = document.createElement('div');
    mapContainer.id = 'noah-minimap';

    const mapCanvas = document.createElement('canvas');
    mapCanvas.width = 512;
    mapCanvas.height = 512;
    mapContainer.appendChild(mapCanvas);
    document.body.appendChild(mapContainer);

    const mapLabel = document.createElement('div');
    mapLabel.id = 'noah-map-label';
    mapLabel.textContent = 'NOAH ISLAND • LIVE MAP';
    document.body.appendChild(mapLabel);

    const mapDirection = document.createElement('div');
    mapDirection.id = 'noah-map-direction';
    mapDirection.textContent = 'N';
    document.body.appendChild(mapDirection);

    const mapContext = mapCanvas.getContext('2d');

    function drawMinimap() {
        const ctx = mapContext;
        const size = mapCanvas.width;
        const center = size / 2;
        const scale = 0.19;

        ctx.clearRect(0, 0, size, size);

        ctx.save();
        ctx.translate(center, center);
        ctx.rotate(player.rotation.y);
        ctx.scale(scale, scale);
        ctx.translate(-player.position.x, -player.position.z);

        ctx.fillStyle = '#547c45';
        ctx.fillRect(-1200, -1200, 2400, 2400);

        for (const area of worldData.forestAreas) {
            ctx.fillStyle = '#315d35';
            ctx.beginPath();
            ctx.arc(area.x, area.z, area.radius, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.fillStyle = '#45494b';
        ctx.fillRect(-10, -1200, 20, 2400);
        ctx.fillRect(-1200, -10, 2400, 20);

        ctx.fillRect(-506, -1200, 13, 2400);
        ctx.fillRect(493, -1200, 13, 2400);
        ctx.fillRect(-1200, -506, 2400, 13);
        ctx.fillRect(-1200, 493, 2400, 13);

        ctx.strokeStyle = '#777a70';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(-500, -575);
        ctx.lineTo(500, 75);
        ctx.moveTo(-500, 575);
        ctx.lineTo(500, -75);
        ctx.stroke();

        for (const building of worldData.buildings) {
            ctx.save();
            ctx.translate(building.x, building.z);
            ctx.fillStyle = '#b8a78b';
            ctx.fillRect(
                -building.width / 2,
                -building.depth / 2,
                building.width,
                building.depth
            );
            ctx.strokeStyle = '#e1d1b6';
            ctx.lineWidth = 2;
            ctx.strokeRect(
                -building.width / 2,
                -building.depth / 2,
                building.width,
                building.depth
            );
            ctx.restore();
        }

        ctx.fillStyle = '#193f27';

        for (const tree of worldData.treePositions) {
            ctx.beginPath();
            ctx.arc(tree.x, tree.z, 4, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();

        ctx.save();
        ctx.translate(center, center);

        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#35d9ff';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.moveTo(0, -20);
        ctx.lineTo(13, 14);
        ctx.lineTo(0, 8);
        ctx.lineTo(-13, 14);
        ctx.closePath();
        ctx.fill();

        ctx.restore();

        const angle = (
            (THREE.MathUtils.radToDeg(player.rotation.y) % 360) + 360
        ) % 360;

        const directions = ['N', 'NO', 'O', 'ZO', 'Z', 'ZW', 'W', 'NW'];

        mapDirection.textContent =
            directions[Math.round(angle / 45) % 8];
    }    }

    // PAUSE MENU
    const pauseStyle = document.createElement('style');

    pauseStyle.textContent = `
        #pause-menu {
            position: fixed !important;
            inset: 0 !important;
            z-index: 1000000 !important;
            display: flex;
            justify-content: flex-end;
            background: rgba(0, 5, 13, 0.55);
            backdrop-filter: blur(5px);
            opacity: 0;
            visibility: hidden;
            pointer-events: none;
            transition: opacity 0.25s ease, visibility 0.25s ease;
            font-family: Arial, Helvetica, sans-serif;
        }

        #pause-menu.open {
            opacity: 1;
            visibility: visible;
            pointer-events: auto;
        }

        #pause-panel {
            width: min(440px, 90vw);
            height: 100%;
            padding: 45px 35px;
            display: flex;
            flex-direction: column;
            background:
                radial-gradient(ellipse at 100% 0%, #123e67 0%, transparent 50%),
                linear-gradient(160deg, #101e30, #050b14 75%);
            border-left: 1px solid #35baff88;
            box-shadow: -15px 0 60px #0009;
            transform: translateX(100%);
            transition: transform 0.3s cubic-bezier(.2,.8,.2,1);
        }

        #pause-menu.open #pause-panel {
            transform: translateX(0);
        }

        .pause-top {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding-bottom: 25px;
            border-bottom: 1px solid #ffffff22;
        }

        .pause-brand {
            color: white;
            font-size: 19px;
            font-weight: 900;
            letter-spacing: 4px;
        }

        .pause-brand span { color: #35d9ff; }

        .pause-status {
            color: #55e8a6;
            font-size: 9px;
            letter-spacing: 2px;
        }

        .pause-heading {
            margin-top: 48px;
            margin-bottom: 8px;
            color: white;
            font-size: 43px;
            font-weight: 900;
            letter-spacing: 2px;
        }

        .pause-subtitle {
            margin-bottom: 35px;
            color: #7897b4;
            font-size: 11px;
            letter-spacing: 2px;
        }

        .pause-buttons {
            display: flex;
            flex-direction: column;
            gap: 10px;
        }

        .pause-button {
            width: 100%;
            min-height: 65px;
            padding: 0 20px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            color: #dceeff;
            background: linear-gradient(100deg, #152c43, #0c1928);
            border: 1px solid #41617d88;
            cursor: pointer;
            text-align: left;
            font-size: 12px;
            font-weight: 900;
            letter-spacing: 2px;
            transition: 0.2s;
        }

        .pause-button:hover {
            color: white;
            background: linear-gradient(100deg, #1763a2, #103252);
            border-color: #35d9ff;
            transform: translateX(-5px);
            box-shadow: 0 0 22px #168cff33;
        }

        .pause-button .pause-icon {
            margin-right: 15px;
            color: #35d9ff;
            font-size: 19px;
        }

        .pause-button .pause-arrow {
            color: #6d9cbd;
            font-size: 18px;
        }

        .pause-button.leave {
            margin-top: 20px;
            color: #ffaaaa;
            border-color: #a8444477;
            background: linear-gradient(100deg, #361c27, #1d121b);
        }

        .pause-button.leave:hover {
            color: white;
            background: linear-gradient(100deg, #a83242, #54202d);
            border-color: #ff6478;
        }

        .pause-footer {
            margin-top: auto;
            padding-top: 20px;
            border-top: 1px solid #ffffff20;
            color: #59748e;
            font-size: 9px;
            letter-spacing: 2px;
            display: flex;
            justify-content: space-between;
        }

        #pause-settings {
            display: none;
            margin-top: 25px;
        }

        #pause-settings.visible { display: block; }

        .pause-setting {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 15px;
            padding: 20px 0;
            border-bottom: 1px solid #ffffff22;
            color: white;
            font-size: 12px;
        }

        .pause-setting input { accent-color: #168cff; }

        .pause-back {
            width: 100%;
            margin-top: 25px;
            padding: 16px;
            color: white;
            background: #1267ad;
            border: 1px solid #35d9ff;
            cursor: pointer;
            font-weight: bold;
            letter-spacing: 2px;
        }

        .pause-back:hover { background: #168cff; }

        @media (max-width: 500px) {
            #pause-panel { padding: 30px 22px; }
            .pause-heading { font-size: 35px; }
        }
    `;

    document.head.appendChild(pauseStyle);

    const pauseMenu = document.createElement('div');
    pauseMenu.id = 'pause-menu';

    pauseMenu.innerHTML = `
        <div id="pause-panel">
            <div class="pause-top">
                <div class="pause-brand">OPEN<span>FRONTIER</span></div>
                <div class="pause-status">SYSTEM PAUSED</div>
            </div>

            <div id="pause-main">
                <div class="pause-heading">PAUSED</div>
                <div class="pause-subtitle">YOUR GAME IS CURRENTLY ON HOLD</div>

                <div class="pause-buttons">
                    <button class="pause-button" id="pause-resume">
                        <span><span class="pause-icon">▶</span>RESUME GAME</span>
                        <span class="pause-arrow">›</span>
                    </button>

                    <button class="pause-button" id="pause-settings-open">
                        <span><span class="pause-icon">⚙</span>SETTINGS</span>
                        <span class="pause-arrow">›</span>
                    </button>

                    <button class="pause-button" id="pause-feedback">
                        <span><span class="pause-icon">◈</span>GAME INFORMATION</span>
                        <span class="pause-arrow">›</span>
                    </button>

                    <button class="pause-button leave" id="pause-leave">
                        <span><span class="pause-icon">↪</span>LEAVE GAME</span>
                        <span class="pause-arrow">›</span>
                    </button>
                </div>
            </div>

            <div id="pause-settings">
                <div class="pause-heading">SETTINGS</div>
                <div class="pause-subtitle">GAME CONFIGURATION</div>

                <div class="pause-setting">
                    <span>Menu effects</span>
                    <input type="checkbox" id="pause-effects" checked>
                </div>

                <div class="pause-setting">
                    <span>Interface glow</span>
                    <input type="range" id="pause-glow" min="0" max="100" value="65">
                </div>

                <button class="pause-back" id="pause-settings-back">BACK</button>
            </div>

            <div class="pause-footer">
                <span>OPEN FRONTIER</span>
                <span>VERSION 1.0.0</span>
            </div>
        </div>
    `;

    document.body.appendChild(pauseMenu);

    const pauseMain = document.getElementById('pause-main');
    const pauseSettings = document.getElementById('pause-settings');

    function openPauseMenu() {
        if (paused || dead) return;

        paused = true;

        for (const key in keys) {
            keys[key] = false;
        }

        pauseMain.style.display = 'block';
        pauseSettings.classList.remove('visible');
        pauseMenu.classList.add('open');

        if (document.pointerLockElement) {
            document.exitPointerLock();
        }
    }

    function closePauseMenu() {
        if (!paused || dead) return;

        paused = false;
        pauseMenu.classList.remove('open');

        renderer.domElement.requestPointerLock().catch(error => {
            console.warn('Pointer Lock kon niet worden gestart:', error);
        });
    }

    // PAUSE BUTTONS
    document.getElementById('pause-resume')
        .addEventListener('click', closePauseMenu);

    document.getElementById('pause-settings-open')
        .addEventListener('click', () => {
            pauseMain.style.display = 'none';
            pauseSettings.classList.add('visible');
        });

    document.getElementById('pause-settings-back')
        .addEventListener('click', () => {
            pauseSettings.classList.remove('visible');
            pauseMain.style.display = 'block';
        });

    document.getElementById('pause-leave')
        .addEventListener('click', () => window.location.reload());

    document.getElementById('pause-feedback')
        .addEventListener('click', () => alert('OPEN FRONTIER V1.0.0'));

    const pauseEffects = document.getElementById('pause-effects');
    const pauseGlow = document.getElementById('pause-glow');

    pauseEffects.addEventListener('change', () => {
        pauseMenu.style.backdropFilter =
            pauseEffects.checked ? 'blur(5px)' : 'none';
    });

    pauseGlow.addEventListener('input', () => {
        document.documentElement.style.setProperty(
            '--glow-strength',
            pauseGlow.value / 100
        );
    });

    // ESC + POINTER LOCK FIX
    let hadPointerLock = false;

    document.addEventListener('pointerlockchange', () => {
        const isLocked =
            document.pointerLockElement === renderer.domElement;

        if (isLocked) {
            hadPointerLock = true;
            return;
        }

        if (hadPointerLock && !paused && !dead) {
            openPauseMenu();
        }
    });

    // KEYBOARD
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            event.preventDefault();

            if (!paused && !dead) {
                openPauseMenu();
            }

            return;
        }

        if (paused || dead) return;

        if (event.code === 'Space') {
            event.preventDefault();

            if (onGround && !event.repeat) {
                verticalVelocity = jumpStrength;
                onGround = false;
            }

            return;
        }

        keys[event.key.toLowerCase()] = true;

        if (event.key.toLowerCase() === 'r') reload();
    });

    document.addEventListener('keyup', event => {
        keys[event.key.toLowerCase()] = false;
    });

    // POINTER LOCK
    renderer.domElement.addEventListener('click', () => {
        if (paused || dead) return;

        if (document.pointerLockElement !== renderer.domElement) {
            renderer.domElement.requestPointerLock();
        }
    });

    document.addEventListener('mousemove', event => {
        if (paused || dead) return;
        if (document.pointerLockElement !== renderer.domElement) return;

        player.rotation.y -= event.movementX * 0.002;
        camera.rotation.x -= event.movementY * 0.002;

        camera.rotation.x = Math.max(
            -1.5,
            Math.min(1.5, camera.rotation.x)
        );
    });

    // SHOOTING
    const raycaster = new THREE.Raycaster();
    raycaster.far = 120;

    const effects = [];

    function isWeaponPart(object) {
        let current = object;

        while (current) {
            if (current === weapon) return true;
            current = current.parent;
        }

        return false;
    }

    function getRemotePlayerFromObject(object) {
        let current = object;

        while (current) {
            for (const remote of remotePlayers.values()) {
                if (current === remote.character) {
                    return remote;
                }
            }

            current = current.parent;
        }

        return null;
    }

    function createTracer(start, end) {
        const geometry = new THREE.BufferGeometry()
            .setFromPoints([start, end]);

        const material = new THREE.LineBasicMaterial({
            color: 0xffd16b,
            transparent: true,
            opacity: 0.9
        });

        const tracer = new THREE.Line(geometry, material);
        scene.add(tracer);

        effects.push({
            object: tracer,
            expires: performance.now() + 75
        });
    }

    function createImpact(position) {
        const material = new THREE.MeshBasicMaterial({
            color: 0xffb43b
        });

        const spark = new THREE.Mesh(
            new THREE.SphereGeometry(0.055, 8, 8),
            material
        );

        spark.position.copy(position);
        scene.add(spark);

        effects.push({
            object: spark,
            expires: performance.now() + 130
        });
    }

    function shoot() {
        if (paused || dead || reloading) return;

        const now = performance.now();

        if (now - lastShot < 170 || ammo <= 0) return;

        lastShot = now;
        ammo--;
        updateAmmo();

        muzzleFlash.visible = true;
        flashUntil = now + 65;
        recoil = Math.min(recoil + 0.11, 0.25);

        if (
            multiplayerConnected &&
            multiplayerSocket &&
            multiplayerSocket.readyState === WebSocket.OPEN
        ) {
            multiplayerSocket.send(JSON.stringify({
                type: 'shot'
            }));
        }

        raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

        const intersections = raycaster.intersectObjects(
            scene.children,
            true
        );

        const hit = intersections.find(
            result => !isWeaponPart(result.object)
        );

        const direction = new THREE.Vector3();
        camera.getWorldDirection(direction);

        const end = hit
            ? hit.point.clone()
            : camera.position.clone().add(direction.multiplyScalar(120));

        const start = new THREE.Vector3();
        muzzlePoint.getWorldPosition(start);

        createTracer(start, end);

        if (hit) {
            createImpact(hit.point);

            const remote = getRemotePlayerFromObject(hit.object);

            if (
                remote &&
                remote.alive &&
                multiplayerConnected &&
                multiplayerSocket &&
                multiplayerSocket.readyState === WebSocket.OPEN
            ) {
                multiplayerSocket.send(JSON.stringify({
                    type: 'damage',
                    targetId: remote.id
                }));
            }
        }
    }

    document.addEventListener('mousedown', event => {
        if (event.button !== 0 || paused || dead) return;
        if (document.pointerLockElement !== renderer.domElement) return;

        shoot();
    });

    // RELOAD
    function reload() {
        if (paused || dead || reloading) return;
        if (ammo === maxAmmo || reserveAmmo <= 0) return;

        reloading = true;

        const status = document.getElementById('weapon-name');
        if (status) status.textContent = 'RELOADING...';

        setTimeout(() => {
            if (dead) {
                reloading = false;
                return;
            }

            const needed = maxAmmo - ammo;
            const amount = Math.min(needed, reserveAmmo);

            ammo += amount;
            reserveAmmo -= amount;
            reloading = false;

            updateAmmo();

            if (status) status.textContent = 'PISTOL';
        }, 1000);
    }

    // REMOTE PLAYER ANIMATIONS
    function updateRemotePlayers(now) {
        for (const remote of remotePlayers.values()) {
            if (remote.alive) {
                remote.character.position.lerp(
                    remote.targetPosition,
                    0.25
                );

                remote.character.rotation.y = THREE.MathUtils.lerp(
                    remote.character.rotation.y,
                    remote.targetYaw,
                    0.25
                );

                if (remote.weapon) {
                    remote.weapon.rotation.x = THREE.MathUtils.lerp(
                        remote.weapon.rotation.x,
                        0,
                        0.22
                    );

                    remote.weapon.position.z = THREE.MathUtils.lerp(
                        remote.weapon.position.z,
                        0.05,
                        0.22
                    );

                    if (now >= remote.flashUntil) {
                        const flash = remote.weapon.userData.muzzleFlash;
                        if (flash) flash.visible = false;
                    }
                }
            } else if (remote.deathStartedAt) {
                const elapsed = now - remote.deathStartedAt;
                const progress = THREE.MathUtils.clamp(
                    elapsed / 900,
                    0,
                    1
                );

                const eased = 1 - Math.pow(1 - progress, 3);

                remote.character.rotation.z =
                    remote.deathStartRotation - eased * (Math.PI / 2);

                remote.character.position.y =
                    remote.deathStartY - eased * 0.45;
            }
        }
    }

    // GAME LOOP
    let lastFrameTime = performance.now();

    function animate() {
        requestAnimationFrame(animate);

        const now = performance.now();
        const delta = Math.min((now - lastFrameTime) / 1000, 0.05);
        lastFrameTime = now;

        if (!paused && !dead) {
            const speed = 48;
            const step = speed * delta;

            if (keys.w) player.translateZ(-step);
            if (keys.s) player.translateZ(step);
            if (keys.a) player.translateX(-step);
            if (keys.d) player.translateX(step);

            if (!onGround) {
                verticalVelocity -= gravity * delta;
                player.position.y += verticalVelocity * delta;

                if (player.position.y <= groundHeight) {
                    player.position.y = groundHeight;
                    verticalVelocity = 0;
                    onGround = true;
                }
            }

            player.position.x = THREE.MathUtils.clamp(
                player.position.x,
                -worldLimit,
                worldLimit
            );

            player.position.z = THREE.MathUtils.clamp(
                player.position.z,
                -worldLimit,
                worldLimit
            );

            recoil = THREE.MathUtils.lerp(recoil, 0, 0.18);
            weapon.rotation.x = -recoil;

            if (now > flashUntil) muzzleFlash.visible = false;

            networkSendTimer += 1;

            if (
                multiplayerConnected &&
                multiplayerSocket &&
                multiplayerSocket.readyState === WebSocket.OPEN &&
                networkSendTimer >= 4
            ) {
                networkSendTimer = 0;

                multiplayerSocket.send(JSON.stringify({
                    type: 'move',
                    x: player.position.x,
                    y: player.position.y,
                    z: player.position.z,
                    yaw: player.rotation.y,
                    pitch: camera.rotation.x
                }));
            }
        }

        updateRemotePlayers(now);

        camera.updateMatrixWorld();
        updateDamageNumbers(now);

        for (let i = effects.length - 1; i >= 0; i--) {
            if (now >= effects[i].expires) {
                scene.remove(effects[i].object);
                effects[i].object.geometry.dispose();
                effects[i].object.material.dispose();
                effects.splice(i, 1);
            }
        }

        drawMinimap();
        renderer.render(scene, camera);
    }

    animate();

    // RESIZE
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();

        renderer.setSize(
            window.innerWidth,
            window.innerHeight
        );
    });
}
