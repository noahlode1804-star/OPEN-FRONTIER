
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';

// ============================================================
// OPEN FRONTIER - STYLIZED LOW POLY WORLD
// Fortnite-inspired colorful world
// Optimized for performance
// ============================================================

export function createWorld(scene, renderer) {

    const WORLD_SIZE = 2400;
    const HALF = WORLD_SIZE / 2;

    const forestAreas = [];
    const treePositions = [];
    const buildings = [];

    function random(min, max) {
        return min + Math.random() * (max - min);
    }

    function choose(array) {
        return array[Math.floor(Math.random() * array.length)];
    }

    function material(color, roughness = 1) {
        return new THREE.MeshStandardMaterial({
            color,
            roughness,
            flatShading: true
        });
    }

    const materials = {
        grass: material(0x70c94b),
        grassDark: material(0x55a83d),
        grassLight: material(0x91dc59),
        road: material(0x555b65),
        roadLine: material(0xffffff),
        sidewalk: material(0xb9c5c6),
        trunk: material(0x80502e),
        rock: material(0x929eaa),
        sand: material(0xe5ca80),
        water: new THREE.MeshStandardMaterial({
            color: 0x32bde8,
            roughness: 0.3,
            metalness: 0
        })
    };

    // ========================================================
    // GROUND
    // ========================================================

    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE),
        materials.grass
    );

    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.1;
    ground.receiveShadow = true;
    scene.add(ground);

    // ========================================================
    // LIGHTING
    // ========================================================

    scene.background = new THREE.Color(0x83cfff);

    if (scene.fog) {
        scene.fog.color.set(0x83cfff);
        scene.fog.near = 650;
        scene.fog.far = 1900;
    } else {
        scene.fog = new THREE.Fog(0x83cfff, 650, 1900);
    }

    const ambient = new THREE.HemisphereLight(
        0xd9f3ff,
        0x65934a,
        2.0
    );

    scene.add(ambient);

    const sunlight = new THREE.DirectionalLight(0xfff3d2, 2.2);
    sunlight.position.set(-300, 600, 250);
    sunlight.castShadow = false;
    scene.add(sunlight);

    // ========================================================
    // ROADS
    // ========================================================

    function road(x, z, width, length, rotation = 0) {

        const mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(width, length),
            materials.road
        );

        mesh.rotation.x = -Math.PI / 2;
        mesh.rotation.z = rotation;
        mesh.position.set(x, 0.015, z);

        scene.add(mesh);
    }

    road(0, 0, 22, WORLD_SIZE);
    road(0, 0, WORLD_SIZE, 22);

    road(-500, 0, 15, WORLD_SIZE);
    road(500, 0, 15, WORLD_SIZE);

    road(0, -500, WORLD_SIZE, 15);
    road(0, 500, WORLD_SIZE, 15);

    road(0, -250, 13, 650, Math.PI / 4);
    road(0, 250, 13, 650, -Math.PI / 4);

    // Road markings in batches.

    const lineGeometry = new THREE.BoxGeometry(0.3, 0.04, 10);
    const lineCount = 180;

    const lines = new THREE.InstancedMesh(
        lineGeometry,
        materials.roadLine,
        lineCount
    );

    const dummy = new THREE.Object3D();
    let lineIndex = 0;

    for (let z = -HALF + 20; z < HALF && lineIndex < lineCount; z += 27) {
        dummy.position.set(0, 0.05, z);
        dummy.updateMatrix();
        lines.setMatrixAt(lineIndex++, dummy.matrix);
    }

    lines.count = lineIndex;
    lines.instanceMatrix.needsUpdate = true;
    scene.add(lines);

    // ========================================================
    // SIDEWALKS
    // ========================================================

    function sidewalk(x, z, width, length) {

        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(width, 0.2, length),
            materials.sidewalk
        );

        mesh.position.set(x, 0.05, z);
        scene.add(mesh);
    }

    sidewalk(-13, 0, 3, WORLD_SIZE);
    sidewalk(13, 0, 3, WORLD_SIZE);
    sidewalk(0, -13, WORLD_SIZE, 3);
    sidewalk(0, 13, WORLD_SIZE, 3);

    // ========================================================
    // INSTANCED TREES
    // ========================================================

    const treeColors = [
        0x238b42,
        0x38a84d,
        0x57bc50,
        0x19733b,
        0x78c94b,
        0x269d66
    ];

    const treeBatches = treeColors.map(color => {

        const geometry = new THREE.IcosahedronGeometry(1, 1);
        const mesh = new THREE.InstancedMesh(
            geometry,
            material(color),
            1800
        );

        mesh.count = 0;
        scene.add(mesh);

        return mesh;
    });

    const trunkBatch = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.35, 0.55, 4, 6),
        materials.trunk,
        1800
    );

    trunkBatch.count = 0;
    scene.add(trunkBatch);

    function addTree(x, z, scale) {

        const index = Math.floor(Math.random() * treeBatches.length);
        const tree = treeBatches[index];

        dummy.position.set(x, 4 * scale, z);

        dummy.rotation.set(
            random(-0.15, 0.15),
            random(0, Math.PI * 2),
            random(-0.15, 0.15)
        );

        dummy.scale.set(
            scale * random(1.0, 1.4),
            scale * random(1.2, 1.8),
            scale * random(1.0, 1.4)
        );

        dummy.updateMatrix();

        if (tree.count < tree.instanceMatrix.count) {
            tree.setMatrixAt(tree.count, dummy.matrix);
            tree.count++;
        }

        dummy.position.set(x, 2 * scale, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(scale, scale, scale);
        dummy.updateMatrix();

        if (trunkBatch.count < trunkBatch.instanceMatrix.count) {
            trunkBatch.setMatrixAt(trunkBatch.count, dummy.matrix);
            trunkBatch.count++;
        }

        treePositions.push({ x, z });
    }

    const forestCenters = [
        [-850, -850, 200],
        [850, -850, 200],
        [-850, 850, 200],
        [850, 850, 200],
        [-350, -850, 140],
        [350, -850, 140],
        [-350, 850, 140],
        [350, 850, 140],
        [-850, 0, 150],
        [850, 0, 150],
        [0, -850, 130],
        [0, 850, 130],
        [-300, 300, 110],
        [300, -300, 110]
    ];

    for (const [x, z, radius] of forestCenters) {

        forestAreas.push({ x, z, radius });

        for (let i = 0; i < 65; i++) {

            const angle = random(0, Math.PI * 2);
            const distance = Math.sqrt(Math.random()) * radius;

            const tx = x + Math.cos(angle) * distance;
            const tz = z + Math.sin(angle) * distance;

            if (Math.abs(tx) < 35 || Math.abs(tz) < 35) continue;

            addTree(tx, tz, random(3, 6));
        }
    }

    for (const batch of treeBatches) {
        batch.instanceMatrix.needsUpdate = true;
        batch.computeBoundingSphere();
    }

    trunkBatch.instanceMatrix.needsUpdate = true;
    trunkBatch.computeBoundingSphere();

    // ========================================================
    // LOW POLY ROCKS
    // ========================================================

    const rockBatch = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(1, 0),
        materials.rock,
        500
    );

    let rockIndex = 0;

    for (let i = 0; i < 400; i++) {

        const x = random(-HALF + 50, HALF - 50);
        const z = random(-HALF + 50, HALF - 50);

        if (Math.abs(x) < 35 || Math.abs(z) < 35) continue;

        dummy.position.set(x, random(0.5, 1.5), z);

        dummy.rotation.set(
            random(0, Math.PI),
            random(0, Math.PI),
            random(0, Math.PI)
        );

        dummy.scale.set(
            random(1.5, 4),
            random(1, 3),
            random(1.5, 4)
        );

        dummy.updateMatrix();

        rockBatch.setMatrixAt(rockIndex++, dummy.matrix);
    }

    rockBatch.count = rockIndex;
    rockBatch.instanceMatrix.needsUpdate = true;
    rockBatch.computeBoundingSphere();
    scene.add(rockBatch);

    // ========================================================
    // HILLS
    // ========================================================

    const hillColors = [
        0x68b94b,
        0x78c954,
        0x55a947,
        0x91cf62
    ];

    const hillGeometry = new THREE.IcosahedronGeometry(1, 1);

    for (let i = 0; i < 30; i++) {

        const hill = new THREE.Mesh(
            hillGeometry,
            material(choose(hillColors))
        );

        hill.position.set(
            random(-HALF + 100, HALF - 100),
            random(8, 20),
            random(-HALF + 100, HALF - 100)
        );

        hill.scale.set(
            random(35, 90),
            random(12, 35),
            random(35, 90)
        );

        if (Math.abs(hill.position.x) < 120 ||
            Math.abs(hill.position.z) < 120) {
            hill.position.x += 180;
        }

        scene.add(hill);
    }

    // ========================================================
    // SIMPLE COLORFUL BUILDINGS
    // ========================================================

    const houseColors = [
        0xffc66d,
        0xf18a72,
        0x79bde8,
        0xb3d77a,
        0xd69be8,
        0xf1d77d,
        0x80d3bd
    ];

    const roofColors = [
        0xc74e43,
        0x4b617b,
        0x7550a3,
        0x374b59,
        0xe27b45
    ];

    function createBuilding(x, z, width, depth, height, rotation = 0) {

        const group = new THREE.Group();

        const wallMaterial = material(choose(houseColors));
        const roofMaterial = material(choose(roofColors));
        const darkMaterial = material(0x45515c);
        const windowMaterial = new THREE.MeshBasicMaterial({
            color: 0x8fe4ff
        });

        function box(w, h, d, mat, px, py, pz) {

            const mesh = new THREE.Mesh(
                new THREE.BoxGeometry(w, h, d),
                mat
            );

            mesh.position.set(px, py, pz);
            group.add(mesh);

            return mesh;
        }

        // Main house.
        box(width, height, depth, wallMaterial, 0, height / 2, 0);

        // Roof.
        const roof = new THREE.Mesh(
            new THREE.ConeGeometry(
                Math.max(width, depth) * 0.85,
                height * 0.55,
                4
            ),
            roofMaterial
        );

        roof.position.y = height + height * 0.22;
        roof.rotation.y = Math.PI / 4;
        roof.scale.set(1, 1, depth / width);
        group.add(roof);

        // Door.
        box(
            width * 0.19,
            height * 0.45,
            0.18,
            darkMaterial,
            0,
            height * 0.225,
            depth / 2 + 0.1
        );

        // Windows.
        for (const side of [-1, 1]) {

            box(
                width * 0.2,
                height * 0.23,
                0.15,
                windowMaterial,
                side * width * 0.29,
                height * 0.65,
                depth / 2 + 0.1
            );
        }

        // Side window.
        box(
            0.15,
            height * 0.23,
            depth * 0.2,
            windowMaterial,
            width / 2 + 0.1,
            height * 0.65,
            0
        );

        group.position.set(x, 0, z);
        group.rotation.y = rotation;

        scene.add(group);

        buildings.push({
            x,
            z,
            width,
            depth,
            height
        });
    }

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
    // BUSHES - INSTANCED
    // ========================================================

    const bushColors = [
        0x338c3b,
        0x57b747,
        0x76c94d
    ];

    const bushBatches = bushColors.map(color => {

        const mesh = new THREE.InstancedMesh(
            new THREE.IcosahedronGeometry(1, 0),
            material(color),
            350
        );

        scene.add(mesh);
        return mesh;
    });

    let bushIndex = 0;

    for (let i = 0; i < 300; i++) {

        const x = random(-HALF + 40, HALF - 40);
        const z = random(-HALF + 40, HALF - 40);

        if (Math.abs(x) < 35 || Math.abs(z) < 35) continue;

        const batch = bushBatches[Math.floor(Math.random() * bushBatches.length)];

        dummy.position.set(x, 1, z);
        dummy.rotation.set(0, random(0, Math.PI), 0);
        dummy.scale.set(
            random(1.5, 3),
            random(1, 2),
            random(1.5, 3)
        );

        dummy.updateMatrix();

        if (batch.count < batch.instanceMatrix.count) {
            batch.setMatrixAt(batch.count, dummy.matrix);
            batch.count++;
        }
    }

    for (const batch of bushBatches) {
        batch.instanceMatrix.needsUpdate = true;
        batch.computeBoundingSphere();
    }

    // ========================================================
    // FLOWERS - SMALL COLORFUL PATCHES
    // ========================================================

    const flowerColors = [
        0xffe45e,
        0xff8acb,
        0xffffff,
        0x9e8aff
    ];

    const flowerBatches = flowerColors.map(color => {

        const mesh = new THREE.InstancedMesh(
            new THREE.SphereGeometry(0.22, 5, 4),
            new THREE.MeshBasicMaterial({ color }),
            300
        );

        scene.add(mesh);
        return mesh;
    });

    for (const batch of flowerBatches) {

        for (let i = 0; i < 75; i++) {

            const x = random(-HALF + 40, HALF - 40);
            const z = random(-HALF + 40, HALF - 40);

            if (Math.abs(x) < 35 || Math.abs(z) < 35) continue;

            dummy.position.set(x, 0.2, z);
            dummy.scale.setScalar(random(0.7, 1.3));
            dummy.rotation.set(0, random(0, Math.PI), 0);
            dummy.updateMatrix();

            batch.setMatrixAt(i, dummy.matrix);
        }

        batch.instanceMatrix.needsUpdate = true;
        batch.computeBoundingSphere();
    }

    // ========================================================
    // SMALL WATER PONDS
    // ========================================================

    function createPond(x, z, width, depth) {

        const pond = new THREE.Mesh(
            new THREE.CircleGeometry(1, 12),
            materials.water
        );

        pond.rotation.x = -Math.PI / 2;
        pond.position.set(x, 0.02, z);
        pond.scale.set(width, depth, 1);

        scene.add(pond);
    }

    createPond(-750, 300, 65, 40);
    createPond(750, -300, 55, 45);
    createPond(300, 800, 45, 30);

    // ========================================================
    // FINAL SETTINGS
    // ========================================================

    return {
        forestAreas,
        treePositions,
        buildings,
        worldSize: WORLD_SIZE
    };
}
