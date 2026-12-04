
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';

// ============================================================
// OPEN FRONTIER - STYLIZED WORLD
// Fortnite-inspired, colorful low-poly environment
// ============================================================

const WORLD_SIZE = 2400;
const HALF_WORLD = WORLD_SIZE / 2;

const COLORS = {
    grass: 0x79bd48,
    grassDark: 0x579b39,
    grassLight: 0x9bd65b,
    road: 0x555b62,
    roadLine: 0xf5f2d9,
    yellow: 0xffd447,
    sidewalk: 0xb9b8ad,
    trunk: 0x79502f,
    leaf1: 0x368b42,
    leaf2: 0x54a843,
    leaf3: 0x78bd4d,
    leaf4: 0x26743b,
    rock1: 0x858d91,
    rock2: 0xa2a9a8,
    building1: 0xe9a65e,
    building2: 0x77b9d8,
    building3: 0xe47d72,
    building4: 0xd7c477,
    building5: 0x9b89cf,
    roof: 0x984f3f,
    window: 0x8dd9f5
};

const random = (min, max) => min + Math.random() * (max - min);
const choose = array => array[Math.floor(Math.random() * array.length)];

const material = (color, roughness = 1) =>
    new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness: 0,
        flatShading: true
    });

const mats = {
    grass: material(COLORS.grass),
    grassDark: material(COLORS.grassDark),
    grassLight: material(COLORS.grassLight),
    road: material(COLORS.road),
    roadLine: material(COLORS.roadLine),
    yellow: material(COLORS.yellow),
    sidewalk: material(COLORS.sidewalk),
    trunk: material(COLORS.trunk),
    leaves: [
        material(COLORS.leaf1),
        material(COLORS.leaf2),
        material(COLORS.leaf3),
        material(COLORS.leaf4)
    ],
    rocks: [
        material(COLORS.rock1),
        material(COLORS.rock2),
        material(0x68777c)
    ],
    windows: material(COLORS.window, 0.3),
    white: material(0xf4eee0),
    dark: material(0x41464c),
    roof: material(COLORS.roof),
    door: material(0x70442f),
    lamp: material(0xffe6a1, 0.3)
};

const dummy = new THREE.Object3D();

function addMesh(scene, geometry, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
}

function createInstanced(scene, geometry, mat, transforms) {
    if (!transforms.length) return null;

    const mesh = new THREE.InstancedMesh(
        geometry,
        mat,
        transforms.length
    );

    mesh.castShadow = false;
    mesh.receiveShadow = true;

    transforms.forEach((transform, index) => {
        dummy.position.set(
            transform.x,
            transform.y,
            transform.z
        );

        dummy.rotation.set(
            transform.rx || 0,
            transform.ry || 0,
            transform.rz || 0
        );

        dummy.scale.set(
            transform.sx || 1,
            transform.sy || 1,
            transform.sz || 1
        );

        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
    });

    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);

    return mesh;
}

// ============================================================
// WORLD GROUND
// ============================================================

function createGround(scene) {
    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE),
        mats.grass
    );

    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.15;
    ground.receiveShadow = true;
    scene.add(ground);

    // Large colored grass patches
    const patchGeometry = new THREE.CircleGeometry(1, 7);
    const patchMaterials = [
        mats.grassDark,
        mats.grassLight
    ];

    for (let i = 0; i < 2; i++) {
        const patches = [];

        for (let j = 0; j < 220; j++) {
            const x = random(-HALF_WORLD, HALF_WORLD);
            const z = random(-HALF_WORLD, HALF_WORLD);

            if (Math.abs(x) < 30 || Math.abs(z) < 30) continue;

            const scale = random(5, 17);

            patches.push({
                x,
                y: -0.05 + i * 0.01,
                z,
                sx: scale,
                sy: scale,
                sz: 1,
                rx: -Math.PI / 2,
                ry: random(0, Math.PI)
            });
        }

        createInstanced(
            scene,
            patchGeometry,
            patchMaterials[i],
            patches
        );
    }
}

// ============================================================
// ROADS
// ============================================================

function createRoad(scene, x, z, width, length, rotation = 0) {
    const road = new THREE.Mesh(
        new THREE.PlaneGeometry(width, length),
        mats.road
    );

    road.rotation.x = -Math.PI / 2;
    road.rotation.z = rotation;
    road.position.set(x, 0.015, z);
    road.receiveShadow = true;
    scene.add(road);

    return road;
}

function createRoads(scene) {
    const roadLength = WORLD_SIZE;

    // Main roads
    createRoad(scene, 0, 0, 22, roadLength);
    createRoad(scene, 0, 0, roadLength, 22);

    // Secondary roads
    createRoad(scene, -500, 0, 14, roadLength);
    createRoad(scene, 500, 0, 14, roadLength);
    createRoad(scene, 0, -500, roadLength, 14);
    createRoad(scene, 0, 500, roadLength, 14);

    // Diagonal roads
    createRoad(scene, 0, -250, 12, 850, Math.PI / 4);
    createRoad(scene, 0, 250, 12, 850, -Math.PI / 4);

    // Road markings
    const whiteLines = [];
    const yellowLines = [];

    for (let i = -1150; i <= 1150; i += 28) {
        whiteLines.push(
            { x: 0, y: 0.045, z: i, sx: 0.22, sy: 0.01, sz: 9 },
            { x: i, y: 0.045, z: 0, sx: 9, sy: 0.01, sz: 0.22 }
        );
    }

    for (let i = -1150; i <= 1150; i += 35) {
        yellowLines.push(
            { x: -9.5, y: 0.05, z: i, sx: 0.16, sy: 0.01, sz: 18 },
            { x: 9.5, y: 0.05, z: i, sx: 0.16, sy: 0.01, sz: 18 },
            { x: i, y: 0.05, z: -9.5, sx: 18, sy: 0.01, sz: 0.16 },
            { x: i, y: 0.05, z: 9.5, sx: 18, sy: 0.01, sz: 0.16 }
        );
    }

    const lineGeometry = new THREE.BoxGeometry(1, 1, 1);

    createInstanced(scene, lineGeometry, mats.roadLine, whiteLines);
    createInstanced(scene, lineGeometry, mats.yellow, yellowLines);

    // Sidewalks
    const sidewalks = [];

    for (const position of [-500, 0, 500]) {
        sidewalks.push(
            { x: position - 15, y: 0.04, z: 0, sx: 3, sy: 0.12, sz: WORLD_SIZE },
            { x: position + 15, y: 0.04, z: 0, sx: 3, sy: 0.12, sz: WORLD_SIZE },
            { x: 0, y: 0.04, z: position - 15, sx: WORLD_SIZE, sy: 0.12, sz: 3 },
            { x: 0, y: 0.04, z: position + 15, sx: WORLD_SIZE, sy: 0.12, sz: 3 }
        );
    }

    createInstanced(
        scene,
        lineGeometry,
        mats.sidewalk,
        sidewalks
    );

    // Crosswalks
    const crosswalks = [];

    for (let i = -4; i <= 4; i++) {
        if (i === 0) continue;

        crosswalks.push(
            { x: i * 2.2, y: 0.06, z: -18, sx: 1.4, sy: 0.02, sz: 8 },
            { x: i * 2.2, y: 0.06, z: 18, sx: 1.4, sy: 0.02, sz: 8 },
            { x: -18, y: 0.06, z: i * 2.2, sx: 8, sy: 0.02, sz: 1.4 },
            { x: 18, y: 0.06, z: i * 2.2, sx: 8, sy: 0.02, sz: 1.4 }
        );
    }

    createInstanced(
        scene,
        lineGeometry,
        mats.roadLine,
        crosswalks
    );
}

// ============================================================
// TREES
// ============================================================

function createTrees(scene) {
    const forestAreas = [
        [-850, -850, 190],
        [850, -850, 190],
        [-850, 850, 190],
        [850, 850, 190],
        [-350, -850, 135],
        [350, -850, 135],
        [-350, 850, 135],
        [350, 850, 135],
        [-850, 0, 145],
        [850, 0, 145],
        [0, -850, 130],
        [0, 850, 130],
        [-300, 300, 110],
        [300, -300, 110]
    ];

    const trunks = [];
    const crowns1 = [];
    const crowns2 = [];
    const crowns3 = [];
    const treePositions = [];

    for (const [centerX, centerZ, radius] of forestAreas) {
        for (let i = 0; i < 105; i++) {
            const angle = random(0, Math.PI * 2);
            const distance = Math.sqrt(Math.random()) * radius;

            const x = centerX + Math.cos(angle) * distance;
            const z = centerZ + Math.sin(angle) * distance;

            if (Math.abs(x) < 32 || Math.abs(z) < 32) continue;

            if (
                Math.abs(x) > HALF_WORLD - 20 ||
                Math.abs(z) > HALF_WORLD - 20
            ) continue;

            const scale = random(0.8, 1.65);
            const height = random(7, 11) * scale;

            treePositions.push({ x, z, scale });

            trunks.push({
                x,
                y: height * 0.38,
                z,
                sx: 0.75 * scale,
                sy: height * 0.38,
                sz: 0.75 * scale,
                ry: random(0, Math.PI)
            });

            const crownSize = random(3.2, 4.7) * scale;

            crowns1.push({
                x,
                y: height * 0.8,
                z,
                sx: crownSize,
                sy: crownSize,
                sz: crownSize,
                ry: random(0, Math.PI)
            });

            crowns2.push({
                x: x + random(-1, 1) * scale,
                y: height * 0.98,
                z: z + random(-1, 1) * scale,
                sx: crownSize * 0.72,
                sy: crownSize * 0.75,
                sz: crownSize * 0.72,
                ry: random(0, Math.PI)
            });

            crowns3.push({
                x: x + random(-1, 1) * scale,
                y: height * 0.65,
                z: z + random(-1, 1) * scale,
                sx: crownSize * 0.7,
                sy: crownSize * 0.65,
                sz: crownSize * 0.7,
                ry: random(0, Math.PI)
            });
        }
    }

    createInstanced(
        scene,
        new THREE.CylinderGeometry(0.55, 0.85, 2, 6),
        mats.trunk,
        trunks
    );

    createInstanced(
        scene,
        new THREE.IcosahedronGeometry(1, 1),
        mats.leaves[0],
        crowns1
    );

    createInstanced(
        scene,
        new THREE.IcosahedronGeometry(1, 1),
        mats.leaves[1],
        crowns2
    );

    createInstanced(
        scene,
        new THREE.IcosahedronGeometry(1, 1),
        mats.leaves[2],
        crowns3
    );

    return { forestAreas, treePositions };
}

// ============================================================
// BUSHES
// ============================================================

function createBushes(scene) {
    const bushes = [];

    for (let i = 0; i < 450; i++) {
        const x = random(-1100, 1100);
        const z = random(-1100, 1100);

        if (Math.abs(x) < 35 || Math.abs(z) < 35) continue;

        const scale = random(1.2, 2.5);

        bushes.push({
            x,
            y: 1,
            z,
            sx: scale,
            sy: scale * 0.7,
            sz: scale
        });
    }

    createInstanced(
        scene,
        new THREE.IcosahedronGeometry(1, 1),
        mats.leaves[1],
        bushes
    );
}

// ============================================================
// ROCKS
// ============================================================

function createRocks(scene) {
    const rockGroups = [[], [], []];

    for (let i = 0; i < 300; i++) {
        const x = random(-1120, 1120);
        const z = random(-1120, 1120);

        if (Math.abs(x) < 35 || Math.abs(z) < 35) continue;

        const scale = random(1, 4);
        const index = Math.floor(random(0, 3));

        rockGroups[index].push({
            x,
            y: scale * 0.35,
            z,
            sx: scale,
            sy: scale * random(0.6, 1.1),
            sz: scale * random(0.7, 1.3),
            rx: random(-0.2, 0.2),
            ry: random(0, Math.PI),
            rz: random(-0.2, 0.2)
        });
    }

    rockGroups.forEach((group, index) => {
        createInstanced(
            scene,
            new THREE.DodecahedronGeometry(1, 0),
            mats.rocks[index],
            group
        );
    });
}

// ============================================================
// GRASS DETAILS AND FLOWERS
// ============================================================

function createGrassDetails(scene) {
    const grassGeometry = new THREE.ConeGeometry(0.13, 0.9, 3);
    const grassTransforms = [];

    for (let i = 0; i < 3500; i++) {
        const x = random(-1150, 1150);
        const z = random(-1150, 1150);

        if (Math.abs(x) < 28 || Math.abs(z) < 28) continue;

        grassTransforms.push({
            x,
            y: 0.4,
            z,
            sx: random(0.6, 1.5),
            sy: random(0.6, 1.6),
            sz: random(0.6, 1.5),
            ry: random(0, Math.PI)
        });
    }

    createInstanced(
        scene,
        grassGeometry,
        mats.grassLight,
        grassTransforms
    );

    const flowerCenters = [];
    const flowerPetals = [];

    const flowerColors = [
        material(0xffd85b),
        material(0xff8fa3),
        material(0xffffff)
    ];

    const flowerGeometry = new THREE.SphereGeometry(0.18, 5, 4);
    const petalGeometry = new THREE.SphereGeometry(0.12, 5, 4);

    for (let i = 0; i < 350; i++) {
        const x = random(-1100, 1100);
        const z = random(-1100, 1100);

        if (Math.abs(x) < 35 || Math.abs(z) < 35) continue;

        const colorIndex = Math.floor(random(0, 3));

        flowerCenters.push({
            x,
            y: 0.8,
            z,
            sx: 0.8,
            sy: 0.8,
            sz: 0.8
        });

        for (let p = 0; p < 4; p++) {
            const angle = (p / 4) * Math.PI * 2;

            flowerPetals.push({
                x: x + Math.cos(angle) * 0.3,
                y: 0.8,
                z: z + Math.sin(angle) * 0.3,
                sx: 1,
                sy: 1,
                sz: 1,
                ry: colorIndex
            });
        }
    }

    createInstanced(
        scene,
        flowerGeometry,
        flowerColors[0],
        flowerCenters
    );

    // Simple decorative flower colors
    const pinkFlowers = flowerPetals.filter((_, i) => i % 8 < 4);
    const whiteFlowers = flowerPetals.filter((_, i) => i % 8 >= 4);

    createInstanced(
        scene,
        petalGeometry,
        flowerColors[1],
        pinkFlowers
    );

    createInstanced(
        scene,
        petalGeometry,
        flowerColors[2],
        whiteFlowers
    );
}

// ============================================================
// BUILDINGS
// ============================================================

function createBuilding(scene, x, z, width, depth, height, color, index) {
    const group = new THREE.Group();

    const wallMaterial = material(color);
    const roofMaterial = mats.roof;

    // Main walls
    const walls = new THREE.Mesh(
        new THREE.BoxGeometry(width, height, depth),
        wallMaterial
    );

    walls.position.y = height / 2 + 0.15;
    group.add(walls);

    // Foundation
    const foundation = new THREE.Mesh(
        new THREE.BoxGeometry(width + 1.5, 0.7, depth + 1.5),
        mats.sidewalk
    );

    foundation.position.y = 0.35;
    group.add(foundation);

    // Roof
    const roof = new THREE.Mesh(
        new THREE.BoxGeometry(width + 2, 1.1, depth + 2),
        roofMaterial
    );

    roof.position.y = height + 0.7;
    group.add(roof);

    // Roof trim
    const roofTrim = new THREE.Mesh(
        new THREE.BoxGeometry(width + 2.5, 0.35, depth + 2.5),
        mats.white
    );

    roofTrim.position.y = height + 0.05;
    group.add(roofTrim);

    // Front windows
    const windowCount = Math.max(2, Math.floor(width / 9));

    for (let i = 0; i < windowCount; i++) {
        const windowX = -width / 2 + (width / (windowCount + 1)) * (i + 1);

        const windowMesh = new THREE.Mesh(
            new THREE.BoxGeometry(3.2, 3.5, 0.25),
            mats.windows
        );

        windowMesh.position.set(
            windowX,
            height * 0.62,
            depth / 2 + 0.15
        );

        group.add(windowMesh);

        const frame = new THREE.Mesh(
            new THREE.BoxGeometry(3.7, 4, 0.2),
            mats.white
        );

        frame.position.set(
            windowX,
            height * 0.62,
            depth / 2 + 0.02
        );

        group.add(frame);

        // Window sits in front of its frame
        windowMesh.position.z = depth / 2 + 0.18;
    }

    // Door
    const door = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 5.2, 0.3),
        mats.door
    );

    door.position.set(
        0,
        2.7,
        depth / 2 + 0.25
    );

    group.add(door);

    // Door handle
    const handle = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 6, 5),
        mats.yellow
    );

    handle.position.set(
        1,
        2.8,
        depth / 2 + 0.48
    );

    group.add(handle);

    // Entrance steps
    const steps = new THREE.Mesh(
        new THREE.BoxGeometry(5, 0.5, 2.5),
        mats.sidewalk
    );

    steps.position.set(0, 0.25, depth / 2 + 1.5);
    group.add(steps);

    // Building color stripe
    const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.1, 0.6, 0.15),
        mats.white
    );

    stripe.position.set(0, height * 0.28, depth / 2 + 0.08);
    group.add(stripe);

    // Some buildings get a balcony
    if (width >= 28 && index % 2 === 0) {
        const balcony = new THREE.Mesh(
            new THREE.BoxGeometry(width * 0.55, 0.45, 3),
            mats.sidewalk
        );

        balcony.position.set(0, height * 0.55, depth / 2 + 2);
        group.add(balcony);

        const railing = new THREE.Mesh(
            new THREE.BoxGeometry(width * 0.55, 0.6, 0.2),
            mats.white
        );

        railing.position.set(0, height * 0.55 + 0.5, depth / 2 + 3.3);
        group.add(railing);
    }

    group.position.set(x, 0, z);

    group.traverse(object => {
        if (object.isMesh) {
            object.castShadow = false;
            object.receiveShadow = true;
        }
    });

    scene.add(group);

    return {
        mesh: group,
        x,
        z,
        width,
        depth,
        height
    };
}

function createBuildings(scene) {
    const buildingData = [
        [-85, -80, 30, 25, 17],
        [-145, -80, 22, 22, 13],
        [85, -85, 32, 28, 20],
        [150, -85, 23, 22, 14],
        [-90, 90, 35, 28, 19],
        [-155, 90, 23, 22, 13],
        [90, 95, 30, 27, 18],
        [155, 95, 23, 22, 14],
        [-300, -150, 35, 30, 19],
        [300, 150, 35, 30, 19],
        [-350, 300, 28, 25, 16],
        [350, -300, 28, 25, 16],
        [-700, -350, 40, 35, 22],
        [700, 350, 40, 35, 22],
        [-700, 450, 30, 28, 17],
        [700, -450, 30, 28, 17],
        [-450, -700, 35, 30, 19],
        [450, 700, 35, 30, 19],
        [-950, 100, 28, 25, 16],
        [950, -100, 28, 25, 16]
    ];

    const buildingColors = [
        COLORS.building1,
        COLORS.building2,
        COLORS.building3,
        COLORS.building4,
        COLORS.building5
    ];

    const buildings = [];

    buildingData.forEach((data, index) => {
        const [x, z, width, depth, height] = data;

        buildings.push(
            createBuilding(
                scene,
                x,
                z,
                width,
                depth,
                height,
                buildingColors[index % buildingColors.length],
                index
            )
        );
    });

    return buildings;
}

// ============================================================
// STREET LIGHTS
// ============================================================

function createStreetLights(scene) {
    const poles = [];
    const arms = [];
    const lamps = [];

    for (let i = -1100; i <= 1100; i += 90) {
        for (const side of [-1, 1]) {
            poles.push({
                x: side * 19,
                y: 4.5,
                z: i,
                sx: 0.25,
                sy: 4.5,
                sz: 0.25
            });

            arms.push({
                x: side * 20.5,
                y: 8.7,
                z: i,
                sx: 2,
                sy: 0.2,
                sz: 0.2
            });

            lamps.push({
                x: side * 22,
                y: 8.5,
                z: i,
                sx: 0.9,
                sy: 0.35,
                sz: 0.9
            });
        }
    }

    createInstanced(
        scene,
        new THREE.CylinderGeometry(0.18, 0.24, 1, 6),
        mats.dark,
        poles
    );

    createInstanced(
        scene,
        new THREE.BoxGeometry(1, 1, 1),
        mats.dark,
        arms
    );

    createInstanced(
        scene,
        new THREE.BoxGeometry(1, 1, 1),
        mats.lamp,
        lamps
    );
}

// ============================================================
// EXTRA DECORATION
// ============================================================

function createExtraDetails(scene) {
    const stones = [];

    for (let i = 0; i < 500; i++) {
        const x = random(-1150, 1150);
        const z = random(-1150, 1150);

        if (Math.abs(x) < 35 || Math.abs(z) < 35) continue;

        const scale = random(0.25, 0.8);

        stones.push({
            x,
            y: scale * 0.35,
            z,
            sx: scale,
            sy: scale * 0.7,
            sz: scale,
            ry: random(0, Math.PI)
        });
    }

    createInstanced(
        scene,
        new THREE.DodecahedronGeometry(1, 0),
        mats.rocks[1],
        stones
    );

    // Benches
    const benchSeats = [];
    const benchLegs = [];

    for (const position of [-520, 0, 520]) {
        benchSeats.push(
            { x: position + 25, y: 1.2, z: 25, sx: 5, sy: 0.25, sz: 1.2 },
            { x: position - 25, y: 1.2, z: -25, sx: 5, sy: 0.25, sz: 1.2 }
        );

        benchLegs.push(
            { x: position + 23, y: 0.55, z: 25, sx: 0.3, sy: 0.7, sz: 0.3 },
            { x: position + 27, y: 0.55, z: 25, sx: 0.3, sy: 0.7, sz: 0.3 },
            { x: position - 27, y: 0.55, z: -25, sx: 0.3, sy: 0.7, sz: 0.3 },
            { x: position - 23, y: 0.55, z: -25, sx: 0.3, sy: 0.7, sz: 0.3 }
        );
    }

    const benchGeometry = new THREE.BoxGeometry(1, 1, 1);

    createInstanced(scene, benchGeometry, mats.trunk, benchSeats);
    createInstanced(scene, benchGeometry, mats.dark, benchLegs);
}

// ============================================================
// WORLD ATMOSPHERE
// ============================================================

function createAtmosphere(scene, renderer) {
    scene.background = new THREE.Color(0x9bd8f5);
    scene.fog = new THREE.Fog(0x9bd8f5, 750, 2300);

    const ambient = new THREE.HemisphereLight(
        0xd8f0ff,
        0x66834b,
        2.0
    );

    scene.add(ambient);

    const sunlight = new THREE.DirectionalLight(
        0xfff0d0,
        2.2
    );

    sunlight.position.set(-250, 450, -180);
    sunlight.castShadow = true;

    sunlight.shadow.mapSize.width = 1024;
    sunlight.shadow.mapSize.height = 1024;

    sunlight.shadow.camera.left = -350;
    sunlight.shadow.camera.right = 350;
    sunlight.shadow.camera.top = 350;
    sunlight.shadow.camera.bottom = -350;

    sunlight.shadow.bias = -0.0003;

    scene.add(sunlight);

    if (renderer) {
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
}

// ============================================================
// MAIN WORLD CREATION
// ============================================================

export function createWorld(scene, renderer) {
    createAtmosphere(scene, renderer);

    createGround(scene);
    createRoads(scene);

    const {
        forestAreas,
        treePositions
    } = createTrees(scene);

    createBushes(scene);
    createRocks(scene);
    createGrassDetails(scene);

    const buildings = createBuildings(scene);

    createStreetLights(scene);
    createExtraDetails(scene);

    return {
        forestAreas,
        treePositions,
        buildings,
        worldSize: WORLD_SIZE
    };
}
