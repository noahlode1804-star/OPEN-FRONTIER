
// ============================================================
// NOAH GAME - ADVANCED DEFAULT PLAYER SKIN
// Detailed 3D character model
// Compatible with existing main.js
// ============================================================

export function createDefaultSkin(THREE, playerColor = 0x35d9ff) {

    const character = new THREE.Group();
    character.name = "NOAH_ADVANCED_PLAYER";

    // ========================================================
    // MATERIALS
    // ========================================================

    function material(color, roughness = 0.65, metalness = 0) {
        return new THREE.MeshStandardMaterial({
            color,
            roughness,
            metalness
        });
    }

    const hoodieMaterial = material(playerColor, 0.85);
    const hoodieDark = material(0x10243a);
    const hoodieLight = material(0x63dfff);

    const skinMaterial = material(0xe8b995, 0.8);
    const skinDark = material(0xc58c70);

    const pantsMaterial = material(0x172b43);
    const pantsLight = material(0x29445e);

    const shoeMaterial = material(0x101827);
    const soleMaterial = material(0xe9f4ff);
    const laceMaterial = material(0xffffff);

    const hairMaterial = material(0x17202b);
    const hairLight = material(0x303d4b);

    const eyeWhite = material(0xffffff);
    const eyeBlack = material(0x10131a, 0.2);

    const mouthMaterial = material(0x713e3b);

    const metalMaterial = material(0x91a9bd, 0.25, 0.7);

    const transparentGlow = new THREE.MeshBasicMaterial({
        color: playerColor,
        transparent: true,
        opacity: 0.35
    });

    // ========================================================
    // HELPER FUNCTIONS
    // ========================================================

    function addMesh(geometry, mat, parent, x, y, z) {
        const mesh = new THREE.Mesh(geometry, mat);

        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        parent.add(mesh);

        return mesh;
    }

    function sphere(parent, mat, x, y, z, sx, sy, sz) {
        const mesh = addMesh(
            new THREE.SphereGeometry(1, 24, 16),
            mat,
            parent,
            x, y, z
        );

        mesh.scale.set(sx, sy, sz);

        return mesh;
    }

    function box(parent, mat, x, y, z, sx, sy, sz) {
        const mesh = addMesh(
            new THREE.BoxGeometry(sx, sy, sz),
            mat,
            parent,
            x, y, z
        );

        return mesh;
    }

    function cylinder(parent, mat, x, y, z, r1, r2, height) {
        return addMesh(
            new THREE.CylinderGeometry(r1, r2, height, 16),
            mat,
            parent,
            x, y, z
        );
    }

    function line(parent, mat, points, radius = 0.008) {
        const curve = new THREE.CatmullRomCurve3(
            points.map(p => new THREE.Vector3(p[0], p[1], p[2]))
        );

        return addMesh(
            new THREE.TubeGeometry(curve, 20, radius, 6, false),
            mat,
            parent,
            0, 0, 0
        );
    }

    function capsuleBetween(parent, mat, start, end, radius) {
        const a = new THREE.Vector3(...start);
        const b = new THREE.Vector3(...end);

        const direction = new THREE.Vector3().subVectors(b, a);
        const length = direction.length();

        const mesh = addMesh(
            new THREE.CapsuleGeometry(radius, Math.max(0.01, length - radius * 2), 5, 12),
            mat,
            parent,
            ...(a.clone().add(b).multiplyScalar(0.5).toArray())
        );

        mesh.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            direction.normalize()
        );

        return mesh;
    }

    // ========================================================
    // BODY GROUPS
    // ========================================================

    const torso = new THREE.Group();
    torso.position.y = 1.05;
    character.add(torso);

    const headGroup = new THREE.Group();
    headGroup.position.y = 1.77;
    character.add(headGroup);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.37, 1.43, 0);
    character.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.37, 1.43, 0);
    character.add(rightArm);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.14, 0.77, 0);
    character.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.14, 0.77, 0);
    character.add(rightLeg);

    // ========================================================
    // TORSO / HOODIE
    // ========================================================

    sphere(
        torso,
        hoodieMaterial,
        0, 0, 0,
        0.34, 0.43, 0.22
    );

    // Chest
    sphere(
        torso,
        hoodieMaterial,
        0, 0.20, -0.015,
        0.33, 0.23, 0.22
    );

    // Waist
    cylinder(
        torso,
        hoodieDark,
        0, -0.36, 0,
        0.25, 0.29, 0.10
    );

    // Hoodie front pocket
    box(
        torso,
        hoodieDark,
        0, -0.17, -0.211,
        0.35, 0.12, 0.025
    );

    // Pocket borders
    line(
        torso,
        hoodieLight,
        [
            [-0.17, -0.12, -0.23],
            [-0.15, -0.23, -0.23],
            [0.15, -0.23, -0.23],
            [0.17, -0.12, -0.23]
        ],
        0.009
    );

    // Zipper
    line(
        torso,
        metalMaterial,
        [
            [0, 0.35, -0.224],
            [0, 0.12, -0.239],
            [0, -0.10, -0.235],
            [0, -0.34, -0.19]
        ],
        0.006
    );

    // Zipper handle
    sphere(
        torso,
        metalMaterial,
        0, -0.03, -0.245,
        0.018, 0.035, 0.012
    );

    // Hoodie seams
    line(
        torso,
        hoodieLight,
        [
            [-0.23, 0.28, -0.15],
            [-0.27, 0.08, -0.17],
            [-0.24, -0.12, -0.17]
        ],
        0.006
    );

    line(
        torso,
        hoodieLight,
        [
            [0.23, 0.28, -0.15],
            [0.27, 0.08, -0.17],
            [0.24, -0.12, -0.17]
        ],
        0.006
    );

    // Drawstrings
    capsuleBetween(
        torso,
        laceMaterial,
        [-0.055, 0.28, -0.23],
        [-0.065, 0.02, -0.24],
        0.007
    );

    capsuleBetween(
        torso,
        laceMaterial,
        [0.055, 0.28, -0.23],
        [0.065, 0.02, -0.24],
        0.007
    );

    // Shoulder details
    sphere(torso, hoodieDark, -0.29, 0.30, 0, 0.08, 0.09, 0.20);
    sphere(torso, hoodieDark, 0.29, 0.30, 0, 0.08, 0.09, 0.20);

    // ========================================================
    // HOOD
    // ========================================================

    const hood = sphere(
        torso,
        hoodieDark,
        0, 0.49, 0.06,
        0.25, 0.23, 0.17
    );

    hood.rotation.x = 0.15;

    sphere(
        torso,
        hoodieMaterial,
        0, 0.50, -0.07,
        0.21, 0.20, 0.10
    );

    // ========================================================
    // HEAD
    // ========================================================

    sphere(
        headGroup,
        skinMaterial,
        0, 0, 0,
        0.235, 0.27, 0.205
    );

    // Jaw
    sphere(
        headGroup,
        skinMaterial,
        0, -0.12, -0.015,
        0.19, 0.12, 0.18
    );

    // Ears
    sphere(headGroup, skinMaterial, -0.235, -0.005, 0, 0.055, 0.085, 0.065);
    sphere(headGroup, skinMaterial, 0.235, -0.005, 0, 0.055, 0.085, 0.065);

    sphere(headGroup, skinDark, -0.255, -0.005, -0.015, 0.025, 0.045, 0.035);
    sphere(headGroup, skinDark, 0.255, -0.005, -0.015, 0.025, 0.045, 0.035);

    // ========================================================
    // FACE
    // ========================================================

    // Eyes
    sphere(headGroup, eyeWhite, -0.085, 0.045, -0.18, 0.052, 0.045, 0.025);
    sphere(headGroup, eyeWhite, 0.085, 0.045, -0.18, 0.052, 0.045, 0.025);

    sphere(headGroup, eyeBlack, -0.085, 0.045, -0.201, 0.025, 0.031, 0.012);
    sphere(headGroup, eyeBlack, 0.085, 0.045, -0.201, 0.025, 0.031, 0.012);

    // Eye highlights
    sphere(headGroup, eyeWhite, -0.093, 0.059, -0.212, 0.009, 0.009, 0.005);
    sphere(headGroup, eyeWhite, 0.077, 0.059, -0.212, 0.009, 0.009, 0.005);

    // Eyebrows
    line(
        headGroup,
        hairMaterial,
        [
            [-0.14, 0.11, -0.18],
            [-0.09, 0.13, -0.19],
            [-0.04, 0.11, -0.18]
        ],
        0.012
    );

    line(
        headGroup,
        hairMaterial,
        [
            [0.04, 0.11, -0.18],
            [0.09, 0.13, -0.19],
            [0.14, 0.11, -0.18]
        ],
        0.012
    );

    // Nose
    sphere(
        headGroup,
        skinDark,
        0, -0.005, -0.215,
        0.035, 0.045, 0.035
    );

    // Mouth
    line(
        headGroup,
        mouthMaterial,
        [
            [-0.055, -0.105, -0.176],
            [0, -0.115, -0.19],
            [0.055, -0.105, -0.176]
        ],
        0.008
    );

    // ========================================================
    // HAIR
    // ========================================================

    sphere(
        headGroup,
        hairMaterial,
        0, 0.19, 0.015,
        0.24, 0.14, 0.22
    );

    // Individual hair locks
    sphere(headGroup, hairMaterial, -0.14, 0.22, -0.09, 0.09, 0.10, 0.10);
    sphere(headGroup, hairMaterial, -0.06, 0.26, -0.10, 0.09, 0.11, 0.09);
    sphere(headGroup, hairLight, 0.04, 0.25, -0.09, 0.09, 0.10, 0.10);
    sphere(headGroup, hairMaterial, 0.14, 0.20, -0.07, 0.08, 0.10, 0.09);

    // Side hair
    sphere(headGroup, hairMaterial, -0.20, 0.10, 0.01, 0.055, 0.12, 0.13);
    sphere(headGroup, hairMaterial, 0.20, 0.10, 0.01, 0.055, 0.12, 0.13);

    // ========================================================
    // ARMS
    // ========================================================

    function createArm(group, side) {

        // Upper arm
        capsuleBetween(
            group,
            hoodieMaterial,
            [0, -0.05, 0],
            [side * 0.025, -0.27, 0],
            0.095
        );

        // Elbow
        sphere(
            group,
            hoodieMaterial,
            side * 0.025, -0.27, 0,
            0.095, 0.095, 0.095
        );

        // Lower sleeve
        capsuleBetween(
            group,
            hoodieMaterial,
            [side * 0.025, -0.27, 0],
            [side * 0.04, -0.48, -0.005],
            0.078
        );

        // Sleeve cuff
        cylinder(
            group,
            hoodieDark,
            side * 0.04, -0.48, 0,
            0.082, 0.082, 0.055
        );

        // Wrist
        capsuleBetween(
            group,
            skinMaterial,
            [side * 0.04, -0.49, 0],
            [side * 0.04, -0.55, -0.005],
            0.052
        );

        // Palm
        sphere(
            group,
            skinMaterial,
            side * 0.04, -0.59, -0.015,
            0.065, 0.075, 0.045
        );

        // Five fingers
        for (let i = 0; i < 4; i++) {

            const offset = (i - 1.5) * 0.025;

            capsuleBetween(
                group,
                skinMaterial,
                [
                    side * 0.04 + offset,
                    -0.63,
                    -0.025
                ],
                [
                    side * 0.04 + offset,
                    -0.69,
                    -0.025
                ],
                0.011
            );
        }

        // Thumb
        capsuleBetween(
            group,
            skinMaterial,
            [
                side * 0.04 + side * 0.055,
                -0.57,
                -0.005
            ],
            [
                side * 0.04 + side * 0.085,
                -0.63,
                -0.025
            ],
            0.016
        );

        // Sleeve stripe
        line(
            group,
            hoodieLight,
            [
                [side * 0.02, -0.34, -0.075],
                [side * 0.03, -0.37, -0.075],
                [side * 0.035, -0.40, -0.075]
            ],
            0.007
        );
    }

    createArm(leftArm, -1);
    createArm(rightArm, 1);

    // ========================================================
    // PANTS / LEGS
    // ========================================================

    function createLeg(group) {

        // Upper trousers
        sphere(
            group,
            pantsMaterial,
            0, -0.12, 0,
            0.125, 0.23, 0.15
        );

        // Lower trousers
        capsuleBetween(
            group,
            pantsMaterial,
            [0, -0.12, 0],
            [0, -0.49, 0],
            0.105
        );

        // Knee detail
        sphere(
            group,
            pantsLight,
            0, -0.25, -0.09,
            0.075, 0.055, 0.025
        );

        // Trouser seam
        line(
            group,
            pantsLight,
            [
                [0.07, -0.10, -0.09],
                [0.075, -0.25, -0.085],
                [0.06, -0.43, -0.08]
            ],
            0.006
        );

        // Side pocket
        box(
            group,
            pantsLight,
            0.09, -0.16, 0.015,
            0.035, 0.13, 0.09
        );

        // Pocket flap
        box(
            group,
            pantsMaterial,
            0.09, -0.10, -0.035,
            0.04, 0.035, 0.075
        );

        // Pocket button
        sphere(
            group,
            metalMaterial,
            0.09, -0.105, -0.078,
            0.012, 0.012, 0.008
        );

        // Ankle cuff
        cylinder(
            group,
            pantsLight,
            0, -0.48, 0,
            0.105, 0.105, 0.045
        );

    }

    createLeg(leftLeg);
    createLeg(rightLeg);

    // ========================================================
    // BELT
    // ========================================================

    cylinder(
        character,
        shoeMaterial,
        0, 0.82, 0,
        0.27, 0.27, 0.07
    );

    box(
        character,
        metalMaterial,
        0, 0.82, -0.265,
        0.065, 0.045, 0.015
    );

    // ========================================================
    // SHOES
    // ========================================================

    function createShoe(x) {

        const shoe = new THREE.Group();

        shoe.position.set(x, 0.08, -0.035);
        character.add(shoe);

        // Main shoe
        sphere(
            shoe,
            shoeMaterial,
            0, 0, -0.04,
            0.115, 0.085, 0.18
        );

        // Toe cap
        sphere(
            shoe,
            pantsLight,
            0, 0.005, -0.16,
            0.105, 0.07, 0.075
        );

        // Sole
        box(
            shoe,
            soleMaterial,
            0, -0.065, -0.045,
            0.22, 0.035, 0.34
        );

        // Heel
        box(
            shoe,
            shoeMaterial,
            0, -0.035, 0.07,
            0.18, 0.06, 0.09
        );

        // Tongue
        box(
            shoe,
            pantsLight,
            0, 0.065, -0.08,
            0.07, 0.045, 0.13
        );

        // Laces
        for (let i = 0; i < 4; i++) {

            const z = -0.13 + i * 0.035;

            line(
                shoe,
                laceMaterial,
                [
                    [-0.045, 0.085, z],
                    [0, 0.09, z - 0.012],
                    [0.045, 0.085, z]
                ],
                0.006
            );
        }

        // Shoe logo
        sphere(
            shoe,
            hoodieLight,
            0.105, 0.025, -0.035,
            0.012, 0.025, 0.035
        );

        return shoe;
    }

    createShoe(-0.14);
    createShoe(0.14);

    // ========================================================
    // HOODIE EXTRA DETAILS
    // ========================================================

    // Small chest logo
    sphere(
        torso,
        hoodieLight,
        0.17, 0.19, -0.205,
        0.035, 0.035, 0.015
    );

    // Logo center
    sphere(
        torso,
        hoodieDark,
        0.17, 0.19, -0.222,
        0.012, 0.012, 0.008
    );

    // Fabric folds
    line(
        torso,
        hoodieDark,
        [
            [-0.18, -0.29, -0.14],
            [-0.10, -0.32, -0.19],
            [-0.03, -0.30, -0.20]
        ],
        0.008
    );

    line(
        torso,
        hoodieDark,
        [
            [0.18, -0.29, -0.14],
            [0.10, -0.32, -0.19],
            [0.03, -0.30, -0.20]
        ],
        0.008
    );

    // ========================================================
    // PLAYER GROUND MARKER
    // ========================================================

    const marker = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.39, 48),
        new THREE.MeshBasicMaterial({
            color: playerColor,
            side: THREE.DoubleSide
        })
    );

    marker.rotation.x = -Math.PI / 2;
    marker.position.y = 0.025;

    character.add(marker);

    // Outer glow
    const glow = new THREE.Mesh(
        new THREE.CircleGeometry(0.34, 48),
        transparentGlow
    );

    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.018;

    character.add(glow);

    // ========================================================
    // SHADOW / MODEL SETTINGS
    // ========================================================

    character.traverse((object) => {

        if (object.isMesh) {
            object.castShadow = true;
            object.receiveShadow = true;
        }

    });

    character.userData.skinVersion = "2.0";
    character.userData.skinName = "NOAH Advanced";

    return character;
}
