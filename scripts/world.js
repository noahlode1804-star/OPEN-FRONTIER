
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';

// ============================================================
// NOAH GAME - ADVANCED REALISTIC WORLD
// ============================================================

export function createWorld(scene, renderer) {

    const WORLD_SIZE = 2400;
    const HALF = WORLD_SIZE / 2;

    const forestAreas = [];
    const treePositions = [];
    const buildings = [];

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    // ========================================================
    // RANDOM HELPERS
    // ========================================================

    function random(min, max) {
        return min + Math.random() * (max - min);
    }

    function choose(array) {
        return array[Math.floor(Math.random() * array.length)];
    }

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    // ========================================================
    // MATERIAL HELPERS
    // ========================================================

    function standardMaterial(color, roughness = 0.8, metalness = 0) {
        return new THREE.MeshStandardMaterial({
            color,
            roughness,
            metalness
        });
    }

    // ========================================================
    // PROCEDURAL TEXTURES
    // ========================================================

    function createTexture(type, size = 512) {

        const canvas = document.createElement('canvas');

        canvas.width = size;
        canvas.height = size;

        const ctx = canvas.getContext('2d');

        const image = ctx.createImageData(size, size);

        for (let i = 0; i < image.data.length; i += 4) {

            const n = Math.random();
            const n2 = Math.random();

            let r = 0;
            let g = 0;
            let b = 0;

            if (type === 'grass') {
                r = 24 + n * 35 + n2 * 12;
                g = 65 + n * 90 + n2 * 25;
                b = 15 + n * 28;
            }

            else if (type === 'road') {
                r = 30 + n * 24;
                g = 32 + n * 25;
                b = 35 + n * 26;
            }

            else if (type === 'bark') {
                r = 48 + n * 45;
                g = 25 + n * 27;
                b = 12 + n * 16;
            }

            else if (type === 'rock') {
                r = 75 + n * 90;
                g = 80 + n * 85;
                b = 85 + n * 80;
            }

            else if (type === 'concrete') {
                r = 105 + n * 50;
                g = 108 + n * 48;
                b = 105 + n * 45;
            }

            else if (type === 'brick') {
                r = 105 + n * 55;
                g = 48 + n * 35;
                b = 35 + n * 25;
            }

            else if (type === 'roof') {
                r = 35 + n * 35;
                g = 39 + n * 35;
                b = 44 + n * 35;
            }

            else if (type === 'sand') {
                r = 130 + n * 65;
                g = 115 + n * 55;
                b = 80 + n * 45;
            }

            image.data[i] = clamp(r, 0, 255);
            image.data[i + 1] = clamp(g, 0, 255);
            image.data[i + 2] = clamp(b, 0, 255);
            image.data[i + 3] = 255;
        }

        ctx.putImageData(image, 0, 0);

        // Add subtle texture patterns.
        if (type === 'road') {

            for (let i = 0; i < 180; i++) {

                ctx.strokeStyle = `rgba(15,15,15,${random(0.03, 0.15)})`;
                ctx.lineWidth = random(1, 3);

                ctx.beginPath();

                const x = random(0, size);
                const y = random(0, size);

                ctx.moveTo(x, y);
                ctx.lineTo(x + random(-15, 15), y + random(5, 35));

                ctx.stroke();
            }
        }

        if (type === 'brick') {

            const brickHeight = 32;
            const brickWidth = 75;

            for (let y = 0; y < size; y += brickHeight) {

                const offset = (Math.floor(y / brickHeight) % 2) * (brickWidth / 2);

                for (let x = -brickWidth; x < size + brickWidth; x += brickWidth) {

                    ctx.strokeStyle = 'rgba(35,25,20,0.28)';
                    ctx.lineWidth = 3;

                    ctx.strokeRect(
                        x + offset,
                        y,
                        brickWidth,
                        brickHeight
                    );
                }
            }
        }

        if (type === 'concrete') {

            for (let i = 0; i < 500; i++) {

                ctx.fillStyle = `rgba(30,30,30,${random(0.02, 0.09)})`;

                ctx.beginPath();
                ctx.arc(
                    random(0, size),
                    random(0, size),
                    random(1, 4),
                    0,
                    Math.PI * 2
                );

                ctx.fill();
            }
        }

        const texture = new THREE.CanvasTexture(canvas);

        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = maxAnisotropy;

        return texture;
    }

    const grassTexture = createTexture('grass');
    grassTexture.repeat.set(150, 150);

    const roadTexture = createTexture('road');
    roadTexture.repeat.set(5, 150);

    const barkTexture = createTexture('bark');
    barkTexture.repeat.set(1, 4);

    const rockTexture = createTexture('rock');
    rockTexture.repeat.set(2, 2);

    const concreteTexture = createTexture('concrete');
    concreteTexture.repeat.set(5, 5);

    const brickTexture = createTexture('brick');
    brickTexture.repeat.set(3, 2);

    const roofTexture = createTexture('roof');
    roofTexture.repeat.set(5, 5);

    const sandTexture = createTexture('sand');
    sandTexture.repeat.set(10, 10);

    // ========================================================
    // WORLD MATERIALS
    // ========================================================

    const grassMaterial = new THREE.MeshStandardMaterial({
        map: grassTexture,
        roughness: 1
    });

    const roadMaterial = new THREE.MeshStandardMaterial({
        map: roadTexture,
        roughness: 0.96
    });

    const barkMaterial = new THREE.MeshStandardMaterial({
        map: barkTexture,
        roughness: 1
    });

    const rockMaterial = new THREE.MeshStandardMaterial({
        map: rockTexture,
        roughness: 1
    });

    const concreteMaterial = new THREE.MeshStandardMaterial({
        map: concreteTexture,
        roughness: 0.95
    });

    const brickMaterial = new THREE.MeshStandardMaterial({
        map: brickTexture,
        roughness: 0.9
    });

    const roofMaterial = new THREE.MeshStandardMaterial({
        map: roofTexture,
        roughness: 0.9
    });

    const sandMaterial = new THREE.MeshStandardMaterial({
        map: sandTexture,
        roughness: 1
    });

    // ========================================================
    // GROUND
    // ========================================================

    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, 1, 1),
        grassMaterial
    );

    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;

    scene.add(ground);

    // Atmospheric fog.
    if (!scene.fog) {
        scene.fog = new THREE.Fog(
            0xa9c0c5,
            500,
            2200
        );
    }

    // ========================================================
    // ROAD SYSTEM
    // ========================================================

    function createRoad(x, z, width, length, rotation = 0) {

        const road = new THREE.Mesh(
            new THREE.PlaneGeometry(width, length),
            roadMaterial
        );

        road.rotation.x = -Math.PI / 2;
        road.rotation.z = rotation;

        road.position.set(x, 0.035, z);

        road.receiveShadow = true;

        scene.add(road);
    }

    createRoad(0, 0, 20, WORLD_SIZE);
    createRoad(0, 0, WORLD_SIZE, 20);

    createRoad(-500, 0, 13, WORLD_SIZE);
    createRoad(500, 0, 13, WORLD_SIZE);

    createRoad(0, -500, WORLD_SIZE, 13);
    createRoad(0, 500, WORLD_SIZE, 13);

    createRoad(0, -250, 13, 650, Math.PI / 4);
    createRoad(0, 250, 13, 650, -Math.PI / 4);

    // ========================================================
    // ROAD MARKINGS
    // ========================================================

    const roadLineMaterial = new THREE.MeshBasicMaterial({
        color: 0xe7e0c7
    });

    const yellowLineMaterial = new THREE.MeshBasicMaterial({
        color: 0xe7b84c
    });

    function createRoadLine(x, z, width, length, material, rotation = 0) {

        const line = new THREE.Mesh(
            new THREE.PlaneGeometry(width, length),
            material
        );

        line.rotation.x = -Math.PI / 2;
        line.rotation.z = rotation;

        line.position.set(x, 0.075, z);

        scene.add(line);
    }

    // Main road markings.
    for (let z = -HALF + 15; z < HALF; z += 28) {

        createRoadLine(
            0,
            z,
            0.22,
            12,
            roadLineMaterial
        );
    }

    for (let x = -HALF + 15; x < HALF; x += 28) {

        createRoadLine(
            x,
            0,
            12,
            0.22,
            roadLineMaterial
        );
    }

    // Yellow edge lines.
    createRoadLine(-8.5, 0, 0.12, WORLD_SIZE, yellowLineMaterial);
    createRoadLine(8.5, 0, 0.12, WORLD_SIZE, yellowLineMaterial);

    createRoadLine(0, -8.5, WORLD_SIZE, 0.12, yellowLineMaterial);
    createRoadLine(0, 8.5, WORLD_SIZE, 0.12, yellowLineMaterial);

    // ========================================================
    // SIDEWALKS
    // ========================================================

    const sidewalkMaterial = new THREE.MeshStandardMaterial({
        map: concreteTexture,
        roughness: 1
    });

    function createSidewalk(x, z, width, length, rotation = 0) {

        const sidewalk = new THREE.Mesh(
            new THREE.BoxGeometry(width, 0.18, length),
            sidewalkMaterial
        );

        sidewalk.position.set(x, 0.06, z);
        sidewalk.rotation.y = rotation;

        sidewalk.receiveShadow = true;
        sidewalk.castShadow = true;

        scene.add(sidewalk);
    }

    createSidewalk(-12, 0, 3, WORLD_SIZE);
    createSidewalk(12, 0, 3, WORLD_SIZE);

    createSidewalk(0, -12, WORLD_SIZE, 3);
    createSidewalk(0, 12, WORLD_SIZE, 3);

    createSidewalk(-507, 0, 2, WORLD_SIZE);
    createSidewalk(507, 0, 2, WORLD_SIZE);

    createSidewalk(0, -507, WORLD_SIZE, 2);
    createSidewalk(0, 507, WORLD_SIZE, 2);

    // ========================================================
    // CROSSWALKS
    // ========================================================

    function createCrosswalk(x, z, horizontal = true) {

        for (let i = -4; i <= 4; i++) {

            if (horizontal) {
                createRoadLine(
                    x + i * 1.6,
                    z,
                    0.85,
                    7,
                    roadLineMaterial
                );
            } else {
                createRoadLine(
                    x,
                    z + i * 1.6,
                    7,
                    0.85,
                    roadLineMaterial
                );
            }
        }
    }

    createCrosswalk(0, -14, true);
    createCrosswalk(0, 14, true);

    createCrosswalk(-14, 0, false);
    createCrosswalk(14, 0, false);

    // ========================================================
    // ROAD DETAILS
    // ========================================================

    const metalMaterial = standardMaterial(0x606b72, 0.35, 0.65);

    const manholeMaterial = standardMaterial(0x30383e, 0.5, 0.6);

    function createManhole(x, z) {

        const group = new THREE.Group();

        const base = new THREE.Mesh(
            new THREE.CylinderGeometry(0.85, 0.85, 0.045, 32),
            manholeMaterial
        );

        base.position.y = 0.09;
        base.receiveShadow = true;

        group.add(base);

        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.65, 0.035, 8, 32),
            metalMaterial
        );

        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.12;

        group.add(ring);

        for (let i = 0; i < 5; i++) {

            const bar = new THREE.Mesh(
                new THREE.BoxGeometry(0.8, 0.025, 0.025),
                metalMaterial
            );

            bar.position.y = 0.12;
            bar.rotation.y = i * 0.35;

            group.add(bar);
        }

        group.position.set(x, 0, z);

        scene.add(group);
    }

    for (let i = -5; i <= 5; i++) {
        createManhole(5, i * 80);
        createManhole(i * 80, 5);
    }

    // ========================================================
    // TREE MATERIALS
    // ========================================================

    const leafMaterials = [
        standardMaterial(0x245b2b, 1),
        standardMaterial(0x326c31, 1),
        standardMaterial(0x194c28, 1),
        standardMaterial(0x477c38, 1),
        standardMaterial(0x547d39, 1),
        standardMaterial(0x28552b, 1)
    ];

    const treeGeometry = new THREE.IcosahedronGeometry(2.4, 2);

    const trunkGeometry = new THREE.CylinderGeometry(
        0.35,
        0.55,
        5,
        12
    );

    const branchMaterial = standardMaterial(0x503322, 1);

    // ========================================================
    // TREES
    // ========================================================

    function createTree(x, z, scale) {

        const tree = new THREE.Group();

        const trunk = new THREE.Mesh(
            trunkGeometry,
            barkMaterial
        );

        trunk.position.y = 2.5 * scale;
        trunk.scale.setScalar(scale);

        trunk.castShadow = true;
        trunk.receiveShadow = true;

        tree.add(trunk);

        // Main branches.
        for (let i = 0; i < 4; i++) {

            const branch = new THREE.Mesh(
                new THREE.CylinderGeometry(
                    0.09 * scale,
                    0.16 * scale,
                    2.5 * scale,
                    8
                ),
                branchMaterial
            );

            const angle = i * Math.PI / 2;

            branch.position.set(
                Math.cos(angle) * 0.7 * scale,
                3.2 * scale,
                Math.sin(angle) * 0.7 * scale
            );

            branch.rotation.z = Math.cos(angle) * 0.65;
            branch.rotation.x = Math.sin(angle) * 0.65;

            tree.add(branch);
        }

        const leafMaterial = choose(leafMaterials);

        // Several layers of foliage.
        for (let i = 0; i < 7; i++) {

            const leaves = new THREE.Mesh(
                treeGeometry,
                leafMaterial
            );

            leaves.position.set(
                random(-1, 1) * scale,
                random(4, 7) * scale,
                random(-1, 1) * scale
            );

            leaves.scale.set(
                scale * random(0.85, 1.25),
                scale * random(0.9, 1.4),
                scale * random(0.85, 1.25)
            );

            leaves.rotation.set(
                random(0, 1),
                random(0, Math.PI * 2),
                random(0, 1)
            );

            leaves.castShadow = true;
            leaves.receiveShadow = true;

            tree.add(leaves);
        }

        tree.position.set(x, 0, z);
        tree.rotation.y = random(0, Math.PI * 2);

        scene.add(tree);

        treePositions.push({ x, z });
    }

    // ========================================================
    // FORESTS
    // ========================================================

    const forestCenters = [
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

    for (const [x, z, radius] of forestCenters) {

        forestAreas.push({ x, z, radius });

        for (let i = 0; i < 105; i++) {

            const angle = random(0, Math.PI * 2);
            const distance = Math.sqrt(Math.random()) * radius;

            const treeX = x + Math.cos(angle) * distance;
            const treeZ = z + Math.sin(angle) * distance;

            if (Math.abs(treeX) < 30 || Math.abs(treeZ) < 30) {
                continue;
            }

            createTree(
                treeX,
                treeZ,
                random(0.8, 1.8)
            );
        }
    }

    // ========================================================
    // BUSHES
    // ========================================================

    const bushMaterials = [
        standardMaterial(0x234d26, 1),
        standardMaterial(0x315e2d, 1),
        standardMaterial(0x3b6b32, 1)
    ];

    const bushGeometry = new THREE.IcosahedronGeometry(1, 1);

    function createBush(x, z, scale = 1) {

        const bush = new THREE.Group();

        for (let i = 0; i < 5; i++) {

            const part = new THREE.Mesh(
                bushGeometry,
                choose(bushMaterials)
            );

            part.position.set(
                random(-0.5, 0.5),
                random(0.3, 0.8),
                random(-0.5, 0.5)
            );

            part.scale.set(
                random(0.5, 0.9) * scale,
                random(0.4, 0.8) * scale,
                random(0.5, 0.9) * scale
            );

            part.castShadow = true;

            bush.add(part);
        }

        bush.position.set(x, 0, z);

        scene.add(bush);
    }

    for (let i = 0; i < 450; i++) {

        const x = random(-HALF + 40, HALF - 40);
        const z = random(-HALF + 40, HALF - 40);

        if (Math.abs(x) < 35 || Math.abs(z) < 35) {
            continue;
        }

        createBush(x, z, random(0.6, 1.5));
    }

    // ========================================================
    // ROCKS
    // ========================================================

    for (let i = 0; i < 300; i++) {

        const x = random(-HALF + 50, HALF - 50);
        const z = random(-HALF + 50, HALF - 50);

        if (Math.abs(x) < 35 || Math.abs(z) < 35) {
            continue;
        }

        const rock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(
                random(1.2, 3.5),
                1
            ),
            rockMaterial
        );

        rock.position.set(
            x,
            random(0.5, 1.5),
            z
        );

        rock.rotation.set(
            random(0, Math.PI),
            random(0, Math.PI),
            random(0, Math.PI)
        );

        rock.scale.set(
            random(0.8, 1.6),
            random(0.6, 1.2),
            random(0.8, 1.6)
        );

        rock.castShadow = true;
        rock.receiveShadow = true;

        scene.add(rock);
    }

    // ========================================================
    // GRASS DETAILS
    // ========================================================

    const grassDetailMaterial = new THREE.MeshStandardMaterial({
        color: 0x739b43,
        roughness: 1
    });

    const grassGeometry = new THREE.ConeGeometry(
        0.12,
        0.7,
        3
    );

    const GRASS_COUNT = 12000;

    const grassDetails = new THREE.InstancedMesh(
        grassGeometry,
        grassDetailMaterial,
        GRASS_COUNT
    );

    const dummy = new THREE.Object3D();

    let grassIndex = 0;

    for (let i = 0; i < GRASS_COUNT; i++) {

        const x = random(-HALF + 20, HALF - 20);
        const z = random(-HALF + 20, HALF - 20);

        // Keep the main roads clear.
        if (Math.abs(x) < 25 || Math.abs(z) < 25) {
            continue;
        }

        dummy.position.set(
            x,
            0.25,
            z
        );

        dummy.rotation.set(
            random(-0.15, 0.15),
            random(0, Math.PI),
            random(-0.15, 0.15)
        );

        dummy.scale.set(
            random(0.6, 1.2),
            random(0.5, 1.5),
            random(0.6, 1.2)
        );

        dummy.updateMatrix();

        grassDetails.setMatrixAt(
            grassIndex++,
            dummy.matrix
        );
    }

    grassDetails.count = grassIndex;
    grassDetails.instanceMatrix.needsUpdate = true;

    grassDetails.receiveShadow = true;

    scene.add(grassDetails);

    // ========================================================
    // FLOWERS
    // ========================================================

    const flowerColors = [
        0xffd75e,
        0xf3eeee,
        0xe58bc4,
        0x9b8cff
    ];

    const flowerMaterials = flowerColors.map(color =>
        new THREE.MeshStandardMaterial({
            color,
            roughness: 0.8
        })
    );

    const flowerStemMaterial = standardMaterial(0x315c2b);

    function createFlower(x, z) {

        const flower = new THREE.Group();

        const stem = new THREE.Mesh(
            new THREE.CylinderGeometry(0.012, 0.018, 0.3, 5),
            flowerStemMaterial
        );

        stem.position.y = 0.15;

        flower.add(stem);

        const center = new THREE.Mesh(
            new THREE.SphereGeometry(0.035, 8, 8),
            choose(flowerMaterials)
        );

        center.position.y = 0.32;

        flower.add(center);

        for (let i = 0; i < 5; i++) {

            const petal = new THREE.Mesh(
                new THREE.SphereGeometry(0.045, 8, 8),
                center.material
            );

            const angle = i * Math.PI * 2 / 5;

            petal.position.set(
                Math.cos(angle) * 0.055,
                0.32,
                Math.sin(angle) * 0.055
            );

            petal.scale.set(1, 0.6, 1);

            flower.add(petal);
        }

        flower.position.set(x, 0, z);

        scene.add(flower);
    }

    for (let i = 0; i < 350; i++) {

        const x = random(-HALF + 40, HALF - 40);
        const z = random(-HALF + 40, HALF - 40);

        if (Math.abs(x) < 30 || Math.abs(z) < 30) {
            continue;
        }

        createFlower(x, z);
    }

    // ========================================================
    // BUILDING MATERIALS
    // ========================================================

    const roofDark = standardMaterial(0x343b45, 0.9);
    const trimMaterial = standardMaterial(0xd0c5ae, 0.75);
    const darkTrimMaterial = standardMaterial(0x303b47, 0.8);

    const glassMaterial = new THREE.MeshStandardMaterial({
        color: 0x69c9ed,
        emissive: 0x16445b,
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.2
    });

    const doorMaterial = standardMaterial(0x49372b, 0.85);

    const lampMaterial = new THREE.MeshStandardMaterial({
        color: 0xffd58b,
        emissive: 0xffa52c,
        emissiveIntensity: 1.2
    });

    const windowFrameMaterial = standardMaterial(0x303943, 0.65);

    // ========================================================
    // BOX HELPER
    // ========================================================

    function addBox(
        parent,
        width,
        height,
        depth,
        material,
        x,
        y,
        z
    ) {

        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(width, height, depth),
            material
        );

        mesh.position.set(x, y, z);

        mesh.castShadow = true;
        mesh.receiveShadow = true;

        parent.add(mesh);

        return mesh;
    }

    // ========================================================
    // BUILDING WINDOWS
    // ========================================================

    function createWindow(parent, x, y, z, width, height, side = 'front') {

        const group = new THREE.Group();

        addBox(
            group,
            width + 0.35,
            height + 0.35,
            0.18,
            windowFrameMaterial,
            0,
            0,
            0
        );

        addBox(
            group,
            width,
            height,
            0.08,
            glassMaterial,
            0,
            0,
            -0.12
        );

        // Vertical divider.
        addBox(
            group,
            0.09,
            height,
            0.12,
            trimMaterial,
            0,
            0,
            -0.18
        );

        // Horizontal divider.
        addBox(
            group,
            width,
            0.08,
            0.12,
            trimMaterial,
            0,
            0,
            -0.18
        );

        // Window sill.
        addBox(
            group,
            width + 0.65,
            0.16,
            0.45,
            trimMaterial,
            0,
            -height / 2 - 0.15,
            -0.08
        );

        group.position.set(x, y, z);

        if (side === 'left' || side === 'right') {
            group.rotation.y = Math.PI / 2;
        }

        parent.add(group);
    }

    // ========================================================
    // DETAILED BUILDINGS
    // ========================================================

    function createBuilding(
        x,
        z,
        width,
        depth,
        height,
        rotation = 0
    ) {

        const building = new THREE.Group();

        const wallColors = [
            0x777f83,
            0x9a8e7a,
            0x777b70,
            0x667b8b,
            0x9b9b91,
            0x887b70,
            0x66716e,
            0x9b7562
        ];

        const wallColor = choose(wallColors);

        const wallMaterial = new THREE.MeshStandardMaterial({
            map: Math.random() > 0.5 ? brickTexture : concreteTexture,
            color: wallColor,
            roughness: 0.9
        });

        // Foundation.
        addBox(
            building,
            width + 1.5,
            0.7,
            depth + 1.5,
            darkTrimMaterial,
            0,
            0.35,
            0
        );

        // Foundation top trim.
        addBox(
            building,
            width + 0.5,
            0.18,
            depth + 0.5,
            trimMaterial,
            0,
            0.78,
            0
        );

        // Main building walls.
        addBox(
            building,
            width,
            height,
            depth,
            wallMaterial,
            0,
            height / 2 + 0.8,
            0
        );

        // Roof.
        addBox(
            building,
            width + 2,
            0.8,
            depth + 2,
            roofMaterial,
            0,
            height + 1.2,
            0
        );

        // Roof top surface.
        addBox(
            building,
            width + 1.2,
            0.15,
            depth + 1.2,
            roofDark,
            0,
            height + 1.68,
            0
        );

        // Roof edge.
        addBox(
            building,
            width + 2.8,
            0.22,
            0.35,
            darkTrimMaterial,
            0,
            height + 1.6,
            depth / 2 + 0.9
        );

        addBox(
            building,
            width + 2.8,
            0.22,
            0.35,
            darkTrimMaterial,
            0,
            height + 1.6,
            -depth / 2 - 0.9
        );

        // Corner columns.
        const corners = [
            [-width / 2 + 0.25, depth / 2 - 0.25],
            [width / 2 - 0.25, depth / 2 - 0.25],
            [-width / 2 + 0.25, -depth / 2 + 0.25],
            [width / 2 - 0.25, -depth / 2 + 0.25]
        ];

        for (const [cx, cz] of corners) {

            addBox(
                building,
                0.35,
                height,
                0.35,
                trimMaterial,
                cx,
                height / 2 + 0.8,
                cz
            );
        }

        // Front windows.
        const windowCount = Math.max(
            2,
            Math.floor(width / 7)
        );

        for (let i = 0; i < windowCount; i++) {

            const wx = -width / 2 +
                ((i + 1) * width) / (windowCount + 1);

            const wy = height * 0.58 + 0.8;
            const wz = depth / 2 + 0.12;

            createWindow(
                building,
                wx,
                wy,
                wz,
                Math.min(2.8, width / windowCount * 0.65),
                Math.min(3.2, height * 0.25)
            );
        }

        // Door frame.
        addBox(
            building,
            3,
            4.5,
            0.22,
            darkTrimMaterial,
            0,
            3.05,
            depth / 2 + 0.14
        );

        // Door.
        addBox(
            building,
            2.45,
            4.1,
            0.14,
            doorMaterial,
            0,
            3.05,
            depth / 2 + 0.3
        );

        // Door panels.
        addBox(
            building,
            0.85,
            1.35,
            0.04,
            darkTrimMaterial,
            -0.62,
            3.6,
            depth / 2 + 0.39
        );

        addBox(
            building,
            0.85,
            1.35,
            0.04,
            darkTrimMaterial,
            0.62,
            3.6,
            depth / 2 + 0.39
        );

        // Door handle.
        const handle = new THREE.Mesh(
            new THREE.SphereGeometry(0.12, 12, 12),
            metalMaterial
        );

        handle.position.set(
            0.75,
            3.05,
            depth / 2 + 0.42
        );

        building.add(handle);

        // Entrance steps.
        addBox(
            building,
            4,
            0.35,
            2,
            concreteMaterial,
            0,
            0.45,
            depth / 2 + 1
        );

        addBox(
            building,
            3.5,
            0.25,
            1.2,
            trimMaterial,
            0,
            0.7,
            depth / 2 + 0.9
        );

        // Exterior lamps.
        for (const side of [-1, 1]) {

            addBox(
                building,
                0.35,
                0.8,
                0.3,
                darkTrimMaterial,
                side * (width / 2 - 1),
                4.1,
                depth / 2 + 0.2
            );

            addBox(
                building,
                0.25,
                0.45,
                0.12,
                lampMaterial,
                side * (width / 2 - 1),
                4.1,
                depth / 2 + 0.4
            );
        }

        // Side windows.
        for (const side of [-1, 1]) {

            for (let i = 0; i < 2; i++) {

                const wz = -depth / 2 +
                    ((i + 1) * depth) / 3;

                createWindow(
                    building,
                    side * (width / 2 + 0.12),
                    height * 0.58 + 0.8,
                    wz,
                    2,
                    2.4,
                    side === -1 ? 'left' : 'right'
                );
            }
        }

        // Rooftop ventilation.
        addBox(
            building,
            3,
            1.1,
            2.5,
            darkTrimMaterial,
            width * 0.25,
            height + 2.1,
            -depth * 0.2
        );

        addBox(
            building,
            1.2,
            0.2,
            1.2,
            trimMaterial,
            width * 0.25,
            height + 2.75,
            -depth * 0.2
        );

        // Ventilation pipes.
        for (let i = 0; i < 3; i++) {

            const pipe = new THREE.Mesh(
                new THREE.CylinderGeometry(0.08, 0.08, 1.5, 10),
                metalMaterial
            );

            pipe.position.set(
                width * 0.25 + i * 0.3,
                height + 2.5,
                -depth * 0.2
            );

            building.add(pipe);
        }

        // Balcony.
        if (width >= 25) {

            addBox(
                building,
                width * 0.55,
                0.35,
                2.5,
                darkTrimMaterial,
                0,
                height * 0.4,
                depth / 2 + 1.4
            );

            addBox(
                building,
                width * 0.55,
                0.12,
                0.12,
                trimMaterial,
                0,
                height * 0.4 + 1.2,
                depth / 2 + 2.5
            );

            for (let i = 0; i < 7; i++) {

                addBox(
                    building,
                    0.12,
                    1.2,
                    0.12,
                    trimMaterial,
                    -width * 0.25 + i * (width * 0.083),
                    height * 0.4 + 0.7,
                    depth / 2 + 2.5
                );
            }
        }

        // Rain gutters.
        for (const side of [-1, 1]) {

            const gutter = new THREE.Mesh(
                new THREE.CylinderGeometry(0.07, 0.07, height, 8),
                darkTrimMaterial
            );

            gutter.position.set(
                side * (width / 2 - 0.45),
                height / 2 + 0.8,
                depth / 2 + 0.18
            );

            building.add(gutter);
        }

        building.position.set(x, 0, z);
        building.rotation.y = rotation;

        scene.add(building);

        buildings.push({
            x,
            z,
            width,
            depth,
            height
        });
    }

    // ========================================================
    // BUILDING LOCATIONS
    // ========================================================

    const buildingLocations = [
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

    for (const data of buildingLocations) {
        createBuilding(...data);
    }

    // ========================================================
    // STREETLIGHTS
    // ========================================================

    const streetlightMetal = standardMaterial(0x303b43, 0.45, 0.65);

    const streetlightGlow = new THREE.MeshStandardMaterial({
        color: 0xffe2a4,
        emissive: 0xffbd63,
        emissiveIntensity: 2
    });

    function createStreetlight(x, z, rotation = 0) {

        const light = new THREE.Group();

        const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.12, 0.19, 8, 12),
            streetlightMetal
        );

        pole.position.y = 4;
        pole.castShadow = true;

        light.add(pole);

        const arm = new THREE.Mesh(
            new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8),
            streetlightMetal
        );

        arm.position.set(0.9, 7.8, 0);
        arm.rotation.z = Math.PI / 2;

        light.add(arm);

        const lamp = new THREE.Mesh(
            new THREE.BoxGeometry(0.8, 0.22, 0.45),
            streetlightMetal
        );

        lamp.position.set(1.9, 7.65, 0);

        light.add(lamp);

        const bulb = new THREE.Mesh(
            new THREE.BoxGeometry(0.55, 0.06, 0.3),
            streetlightGlow
        );

        bulb.position.set(1.9, 7.5, 0);

        light.add(bulb);

        // Base.
        const base = new THREE.Mesh(
            new THREE.CylinderGeometry(0.3, 0.35, 0.45, 12),
            streetlightMetal
        );

        base.position.y = 0.22;

        light.add(base);

        light.position.set(x, 0, z);
        light.rotation.y = rotation;

        scene.add(light);
    }

    for (let z = -HALF + 80; z < HALF; z += 160) {

        createStreetlight(-17, z);
        createStreetlight(17, z, Math.PI);
    }

    for (let x = -HALF + 80; x < HALF; x += 160) {

        createStreetlight(x, -17, Math.PI / 2);
        createStreetlight(x, 17, -Math.PI / 2);
    }

    // ========================================================
    // TRAFFIC SIGNS
    // ========================================================

    const signPoleMaterial = standardMaterial(0x555f68, 0.55, 0.45);

    const signWhite = standardMaterial(0xf4f4ef, 0.7);
    const signRed = standardMaterial(0xc73535, 0.7);

    function createTrafficSign(x, z, type = 'stop') {

        const sign = new THREE.Group();

        const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.07, 3.4, 8),
            signPoleMaterial
        );

        pole.position.y = 1.7;

        sign.add(pole);

        if (type === 'stop') {

            const board = new THREE.Mesh(
                new THREE.CylinderGeometry(0.65, 0.65, 0.1, 8),
                signRed
            );

            board.rotation.y = Math.PI / 8;
            board.position.y = 3.4;

            sign.add(board);

        } else {

            const board = new THREE.Mesh(
                new THREE.BoxGeometry(0.9, 0.65, 0.1),
                signWhite
            );

            board.position.y = 3.3;

            sign.add(board);
        }

        sign.position.set(x, 0, z);

        scene.add(sign);
    }

    createTrafficSign(-18, -18, 'stop');
    createTrafficSign(18, 18, 'stop');

    createTrafficSign(-510, -25, 'normal');
    createTrafficSign(510, 25, 'normal');

    // ========================================================
    // BENCHES
    // ========================================================

    const benchWood = standardMaterial(0x70472e, 0.9);

    function createBench(x, z, rotation = 0) {

        const bench = new THREE.Group();

        // Seat.
        for (let i = 0; i < 3; i++) {

            addBox(
                bench,
                2.2,
                0.12,
                0.22,
                benchWood,
                0,
                0.75,
                -0.22 + i * 0.22
            );
        }

        // Backrest.
        for (let i = 0; i < 3; i++) {

            addBox(
                bench,
                2.2,
                0.12,
                0.18,
                benchWood,
                0,
                1.1 + i * 0.2,
                0.42
            );
        }

        // Legs.
        for (const side of [-1, 1]) {

            addBox(
                bench,
                0.14,
                0.75,
                0.14,
                streetlightMetal,
                side * 0.85,
                0.38,
                0
            );
        }

        bench.position.set(x, 0, z);
        bench.rotation.y = rotation;

        scene.add(bench);
    }

    createBench(-20, -35);
    createBench(20, 35, Math.PI);
    createBench(-520, 40);
    createBench(520, -40, Math.PI);

    // ========================================================
    // SMALL DECORATIVE STONES
    // ========================================================

    for (let i = 0; i < 500; i++) {

        const x = random(-HALF + 20, HALF - 20);
        const z = random(-HALF + 20, HALF - 20);

        if (Math.abs(x) < 28 || Math.abs(z) < 28) {
            continue;
        }

        const stone = new THREE.Mesh(
            new THREE.DodecahedronGeometry(random(0.12, 0.45), 0),
            rockMaterial
        );

        stone.position.set(x, 0.2, z);

        stone.scale.set(
            random(0.8, 1.5),
            random(0.5, 0.9),
            random(0.8, 1.4)
        );

        stone.rotation.set(
            random(0, 1),
            random(0, Math.PI),
            random(0, 1)
        );

        scene.add(stone);
    }

    // ========================================================
    // FINAL WORLD SETTINGS
    // ========================================================

    return {
        forestAreas,
        treePositions,
        buildings,
        worldSize: WORLD_SIZE
    };
}
