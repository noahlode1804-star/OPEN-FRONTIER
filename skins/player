// NOAH GAME - DEFAULT PLAYER SKIN

export function createDefaultSkin(THREE, playerColor = 0x35d9ff) {
    const character = new THREE.Group();

    const bodyMaterial = new THREE.MeshStandardMaterial({
        color: playerColor,
        roughness: 0.55
    });

    const darkMaterial = new THREE.MeshStandardMaterial({
        color: 0x152a42,
        roughness: 0.7
    });

    const faceMaterial = new THREE.MeshStandardMaterial({
        color: 0xf0f6ff,
        roughness: 0.45
    });

    const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.27, 0.65, 5, 10),
        bodyMaterial
    );

    body.position.y = 1.05;
    body.castShadow = true;
    character.add(body);

    const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 10),
        faceMaterial
    );

    head.position.y = 1.72;
    head.castShadow = true;
    character.add(head);

    const eyeGeometry = new THREE.SphereGeometry(0.035, 8, 8);
    const eyeMaterial = new THREE.MeshBasicMaterial({
        color: 0x101827
    });

    const leftEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    leftEye.position.set(-0.085, 1.76, -0.205);
    character.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    rightEye.position.set(0.085, 1.76, -0.205);
    character.add(rightEye);

    const armGeometry = new THREE.CapsuleGeometry(0.09, 0.42, 4, 8);

    const leftArm = new THREE.Mesh(armGeometry, bodyMaterial);
    leftArm.position.set(-0.37, 1.05, 0);
    leftArm.rotation.z = -0.16;
    character.add(leftArm);

    const rightArm = new THREE.Mesh(armGeometry, bodyMaterial);
    rightArm.position.set(0.37, 1.05, 0);
    rightArm.rotation.z = 0.16;
    character.add(rightArm);

    const legGeometry = new THREE.CapsuleGeometry(0.105, 0.38, 4, 8);

    const leftLeg = new THREE.Mesh(legGeometry, darkMaterial);
    leftLeg.position.set(-0.14, 0.37, 0);
    character.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeometry, darkMaterial);
    rightLeg.position.set(0.14, 0.37, 0);
    character.add(rightLeg);

    const marker = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.39, 24),
        new THREE.MeshBasicMaterial({
            color: playerColor,
            side: THREE.DoubleSide
        })
    );

    marker.rotation.x = -Math.PI / 2;
    marker.position.y = 0.025;
    character.add(marker);

    return character;
}