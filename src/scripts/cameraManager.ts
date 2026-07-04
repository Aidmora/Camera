// Side-effect: registra el coordinador de colisiones que usa la cámara FPS
// (checkCollisions/applyGravity). Sin esto, Babylon 9.x lanza un error en runtime.
import "@babylonjs/core/Collisions/collisionCoordinator";

import { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { TargetCamera } from "@babylonjs/core/Cameras/targetCamera";
import { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { FollowCamera } from "@babylonjs/core/Cameras/followCamera";
import { FlyCamera } from "@babylonjs/core/Cameras/flyCamera";
import { DeviceOrientationCamera } from "@babylonjs/core/Cameras/deviceOrientationCamera";

import { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { TextBlock } from "@babylonjs/gui/2D/controls/textBlock";
import { Control } from "@babylonjs/gui/2D/controls/control";

import { IScript } from "babylonjs-editor-tools";

/* ============================================================================
 * TALLER: LOS 5 TIPOS DE CÁMARA DE BABYLON.JS
 * ----------------------------------------------------------------------------
 * Tecla 1 — UniversalCamera .......... "Laberinto de Escape" (FPS)
 * Tecla 2 — ArcRotateCamera .......... "Sistema Solar" (orbital)
 * Tecla 3 — FollowCamera ............. "Simulador de Carreras" (seguimiento)
 * Tecla 4 — FlyCamera ................ "Vista de Águila: Skyline" (vuelo)
 * Tecla 5 — DeviceOrientationCamera .. "Galería de Esculturas" (giroscopio)
 *
 * Todo el contenido se genera por código con primitivos (cero assets externos).
 * La escena de la plantilla usa una escala tipo "centímetros" (el suelo mide
 * 102400 y la gravedad física es -981), así que todas las medidas de abajo
 * están pensadas en esa escala.
 * ==========================================================================*/

/* ----------------------------- ZONAS / GLOBAL ----------------------------- */
/** Separación entre el centro de cada diorama, sobre el eje X. */
const ZONE_SPACING = 2000;
/** X del primer diorama (el contenido de la plantilla queda intacto en el origen). */
const ZONE_X_START = 2000;
/** Plano lejano de TODAS las cámaras del taller. Al ser menor que ZONE_SPACING,
 *  ningún diorama ve a su vecino. Nota: también oculta el skybox de la plantilla,
 *  así que el fondo pasa a ser el clearColor de la escena. Súbelo si prefieres
 *  ver el cielo (a costa de ver los dioramas vecinos a lo lejos). */
const CAMERA_MAX_Z = 1900;
/** La luz "sun" de la plantilla tiene intensidad ~3.4; este factor atenúa los
 *  colores difusos de los materiales del taller para que no se quemen. */
const DIFFUSE_SCALE = 0.3;
/** Luz de relleno propia del taller (hemisférica). */
const FILL_LIGHT_INTENSITY = 0.35;

/* --------------------- 1) LABERINTO FPS (UniversalCamera) ----------------- */
/** Tamaño de celda del laberinto. '#' = pared, '.' = pasillo, S = spawn, G = meta. */
const MAZE_CELL = 140;
const MAZE_WALL_HEIGHT = 300;
const MAZE_LAYOUT = [
	"#########",
	"#G#.....#",
	"#.#.###.#",
	"#.#.#.#.#",
	"#...#.#.#",
	"###.#.#.#",
	"#...#...#",
	"#.#####.#",
	"#S......#",
	"#########",
];
/** Velocidad de caminata (unidades por frame de FreeCamera). */
const FPS_SPEED = 12;
/** Gravedad de colisiones para la cámara FPS (scene.gravity, unidades/frame). */
const FPS_GRAVITY = new Vector3(0, -60, 0);
/** "Cuerpo" del jugador: radios del elipsoide de colisión (x = ancho, y = media altura). */
const FPS_ELLIPSOID = new Vector3(35, 85, 35);
const MAZE_WALL_COLOR = new Color3(0.55, 0.55, 0.65);
const MAZE_FLOOR_COLOR = new Color3(0.35, 0.32, 0.3);
const MAZE_GOAL_COLOR = new Color3(0.1, 0.9, 0.3);

/* --------------------- 2) SISTEMA SOLAR (ArcRotateCamera) ------------------ */
/** Altura del sistema sobre el suelo, para que las órbitas "floten" en el espacio. */
const SOLAR_HEIGHT = 300;
const SUN_DIAMETER = 160;
const SUN_COLOR = new Color3(1, 0.68, 0.15);
/** Planetas: diámetro, radio de órbita, velocidad angular (rad/s) y color. */
const PLANETS = [
	{ name: "mercurio", diameter: 26, orbitRadius: 240, speed: 0.9, color: new Color3(0.8, 0.65, 0.45) },
	{ name: "venus", diameter: 38, orbitRadius: 330, speed: 0.55, color: new Color3(0.9, 0.55, 0.2) },
	{ name: "tierra", diameter: 42, orbitRadius: 430, speed: 0.35, color: new Color3(0.25, 0.5, 0.95) },
	{ name: "marte", diameter: 32, orbitRadius: 530, speed: 0.22, color: new Color3(0.85, 0.3, 0.15) },
];
const ORBIT_RADIUS_LIMITS = { lower: 260, upper: 1300 };

/* --------------------- 3) CARRERAS (FollowCamera) -------------------------- */
/** Semiejes de la elipse de la pista. */
const TRACK_RADIUS_X = 450;
const TRACK_RADIUS_Z = 280;
const TRACK_SEGMENTS = 48;
const TRACK_ROAD_WIDTH = 80;
/** Velocidad angular del auto sobre la elipse (rad/s). */
const CAR_ANGULAR_SPEED = 0.6;
const CAR_BODY_COLOR = new Color3(0.9, 0.15, 0.1);
/** Parámetros de seguimiento cinematográfico de la FollowCamera. */
const FOLLOW_RADIUS = 260;
const FOLLOW_HEIGHT_OFFSET = 100;
const FOLLOW_ROTATION_OFFSET = 180;
const FOLLOW_ACCELERATION = 0.02;
const FOLLOW_MAX_SPEED = 40;

/* --------------------- 4) SKYLINE (FlyCamera) ------------------------------ */
const SKYLINE_COLS = 5;
const SKYLINE_ROWS = 4;
const SKYLINE_SPACING = 220;
const BUILDING_MIN_HEIGHT = 120;
const BUILDING_MAX_HEIGHT = 550;
const BUILDING_MIN_WIDTH = 70;
const BUILDING_MAX_WIDTH = 150;
/** Semilla del generador pseudoaleatorio: el skyline es igual en cada recarga. */
const SKYLINE_SEED = 1337;
/** Velocidad de vuelo de la FlyCamera (unidades por frame). */
const FLY_SPEED = 25;
/** Posición inicial: elevada y retirada, mirando al centro del skyline. */
const FLY_START_OFFSET = new Vector3(0, 750, -950);

/* --------------------- 5) GALERÍA (DeviceOrientationCamera) ---------------- */
const ROOM_SIZE = 500;
const ROOM_WALL_HEIGHT = 260;
const ROOM_WALL_THICKNESS = 20;
const PEDESTAL_HEIGHT = 90;
const PEDESTAL_DIAMETER = 70;
/** Velocidad de caminata dentro de la galería. */
const GALLERY_SPEED = 6;
/** Altura de ojos del visitante. */
const GALLERY_EYE_HEIGHT = 110;

/* ========================================================================== */

type CameraEntry = {
	name: string;
	typeName: string;
	camera: TargetCamera;
	hint: () => string;
};

/** Generador pseudoaleatorio determinista (LCG) para el skyline. */
function createRandom(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 4294967296;
	};
}

export default class SceneComponent implements IScript {
	private _scene!: Scene;
	private _entries: CameraEntry[] = [];
	private _activeIndex = -1;

	private _planetPivots: { pivot: TransformNode; speed: number }[] = [];
	private _carBody: Mesh | null = null;
	private _carAngle = 0;
	private _trackCenter = Vector3.Zero();

	private _gyroAvailable = false;

	private _ui: AdvancedDynamicTexture | null = null;
	private _uiText: TextBlock | null = null;

	private _keyListener: ((ev: KeyboardEvent) => void) | null = null;
	private _pointerDownListener: (() => void) | null = null;
	private _orientationListener: ((ev: DeviceOrientationEvent) => void) | null = null;

	public constructor(public mesh: Mesh) {}

	public onStart(): void {
		const scene = this.mesh.getScene();
		this._scene = scene;
		(window as any).__tallerScene = scene; // DEBUG: quitar

		scene.collisionsEnabled = true;
		scene.gravity = FPS_GRAVITY.clone();

		// Luz de relleno para que los primitivos del taller siempre sean visibles.
		const fill = new HemisphericLight("tallerFillLight", new Vector3(0.2, 1, 0.3), scene);
		fill.intensity = FILL_LIGHT_INTENSITY;

		this._buildMaze(this._zoneCenter(0));
		this._buildSolarSystem(this._zoneCenter(1));
		this._buildRaceTrack(this._zoneCenter(2));
		this._buildSkyline(this._zoneCenter(3));
		this._buildGallery(this._zoneCenter(4));

		this._createUI();
		this._setupListeners();

		// La plantilla hace `scene.activeCamera.attachControl()` justo después de
		// cargar la escena. Activamos la cámara 1 en el primer frame de render,
		// que ocurre después de eso, para quedarnos con el control limpio.
		scene.onBeforeRenderObservable.addOnce(() => this._switchTo(0));

		scene.onDisposeObservable.addOnce(() => this._cleanup());
	}

	public onUpdate(): void {
		const dt = this._scene.getEngine().getDeltaTime() / 1000;

		// Órbitas del sistema solar.
		for (const p of this._planetPivots) {
			p.pivot.rotation.y += p.speed * dt;
		}

		// Auto recorriendo la elipse de la pista.
		if (this._carBody) {
			this._carAngle += CAR_ANGULAR_SPEED * dt;
			const cos = Math.cos(this._carAngle);
			const sin = Math.sin(this._carAngle);
			this._carBody.position.set(
				this._trackCenter.x + TRACK_RADIUS_X * cos,
				this._carBody.position.y,
				this._trackCenter.z + TRACK_RADIUS_Z * sin,
			);
			// Orientación según la tangente de la elipse.
			const tangentX = -TRACK_RADIUS_X * sin;
			const tangentZ = TRACK_RADIUS_Z * cos;
			this._carBody.rotation.y = Math.atan2(tangentX, tangentZ);
		}
	}

	/* ------------------------------ utilidades ------------------------------ */

	private _zoneCenter(index: number): Vector3 {
		return new Vector3(ZONE_X_START + index * ZONE_SPACING, 0, 0);
	}

	private _makeMaterial(name: string, color: Color3, emissive = false): StandardMaterial {
		const mat = new StandardMaterial(name, this._scene);
		if (emissive) {
			mat.emissiveColor = color;
			mat.disableLighting = true;
			mat.diffuseColor = Color3.Black();
		} else {
			mat.diffuseColor = color.scale(DIFFUSE_SCALE);
			mat.specularColor = new Color3(0.05, 0.05, 0.05);
		}
		return mat;
	}

	/** Piso propio del diorama (el techo del box queda en y=1 para no pelear
	 *  en z-fighting con el ground gigante de la plantilla, que está en y=0). */
	private _makeFloor(name: string, center: Vector3, width: number, depth: number, color: Color3, parent: TransformNode): Mesh {
		const floor = CreateBox(name, { width, depth, height: 20 }, this._scene);
		floor.position.set(center.x, -9, center.z);
		floor.material = this._makeMaterial(`${name}Mat`, color);
		floor.parent = parent;
		return floor;
	}

	/* --------------------- 1) Laberinto FPS --------------------------------- */

	private _buildMaze(center: Vector3): void {
		const scene = this._scene;
		const root = new TransformNode("taller1-laberinto", scene);

		const rows = MAZE_LAYOUT.length;
		const cols = MAZE_LAYOUT[0].length;

		const floor = this._makeFloor("mazeFloor", center, cols * MAZE_CELL, rows * MAZE_CELL, MAZE_FLOOR_COLOR, root);
		floor.checkCollisions = true;

		const wallMat = this._makeMaterial("mazeWallMat", MAZE_WALL_COLOR);
		const goalMat = this._makeMaterial("mazeGoalMat", MAZE_GOAL_COLOR, true);

		let spawn = center.clone();

		for (let r = 0; r < rows; r++) {
			for (let c = 0; c < cols; c++) {
				const ch = MAZE_LAYOUT[r][c];
				const x = center.x + (c - (cols - 1) / 2) * MAZE_CELL;
				const z = center.z + ((rows - 1) / 2 - r) * MAZE_CELL;

				if (ch === "#") {
					const wall = CreateBox(`mazeWall_${r}_${c}`, { width: MAZE_CELL, depth: MAZE_CELL, height: MAZE_WALL_HEIGHT }, scene);
					wall.position.set(x, 1 + MAZE_WALL_HEIGHT / 2, z);
					wall.material = wallMat;
					wall.checkCollisions = true;
					wall.parent = root;
				} else if (ch === "G") {
					const goal = CreateBox("mazeGoal", { size: 70 }, scene);
					goal.position.set(x, 1 + 35, z);
					goal.material = goalMat;
					goal.parent = root;
				} else if (ch === "S") {
					spawn = new Vector3(x, 0, z);
				}
			}
		}

		const camera = new UniversalCamera("camara1-universal", new Vector3(spawn.x, 150, spawn.z), scene);
		camera.maxZ = CAMERA_MAX_Z;
		camera.speed = FPS_SPEED;
		camera.applyGravity = true;
		camera.checkCollisions = true;
		camera.ellipsoid = FPS_ELLIPSOID.clone();
		camera.setTarget(new Vector3(spawn.x, 150, spawn.z + 300)); // mirando hacia el laberinto (norte)
		// WASD además de las flechas.
		camera.keysUp.push(87); // W
		camera.keysDown.push(83); // S
		camera.keysLeft.push(65); // A
		camera.keysRight.push(68); // D

		this._entries[0] = {
			name: "Laberinto de Escape",
			typeName: "UniversalCamera",
			camera,
			hint: () => "WASD/flechas para caminar · click para capturar el mouse (Esc lo libera) · llega al bloque verde",
		};
	}

	/* --------------------- 2) Sistema Solar --------------------------------- */

	private _buildSolarSystem(center: Vector3): void {
		const scene = this._scene;
		const root = new TransformNode("taller2-sistemaSolar", scene);
		const sunCenter = new Vector3(center.x, SOLAR_HEIGHT, center.z);

		const sun = CreateSphere("sol", { diameter: SUN_DIAMETER, segments: 24 }, scene);
		sun.position.copyFrom(sunCenter);
		sun.material = this._makeMaterial("solMat", SUN_COLOR, true);
		sun.parent = root;

		for (const planet of PLANETS) {
			// Pivote en el centro del Sol: rotarlo en Y hace orbitar al planeta.
			const pivot = new TransformNode(`pivote-${planet.name}`, scene);
			pivot.position.copyFrom(sunCenter);
			pivot.parent = root;

			const mesh = CreateSphere(`planeta-${planet.name}`, { diameter: planet.diameter, segments: 16 }, scene);
			mesh.position.set(planet.orbitRadius, 0, 0);
			mesh.material = this._makeMaterial(`planetaMat-${planet.name}`, planet.color);
			mesh.parent = pivot;

			// Anillo visual de la órbita.
			const orbit = CreateTorus(`orbita-${planet.name}`, { diameter: planet.orbitRadius * 2, thickness: 1.5, tessellation: 64 }, scene);
			orbit.position.copyFrom(sunCenter);
			orbit.material = this._makeMaterial(`orbitaMat-${planet.name}`, new Color3(0.4, 0.4, 0.45), true);
			orbit.parent = root;

			this._planetPivots.push({ pivot, speed: planet.speed });
		}

		const camera = new ArcRotateCamera("camara2-arcRotate", -Math.PI / 2, 1.05, 900, sunCenter.clone(), scene);
		camera.maxZ = CAMERA_MAX_Z;
		camera.lowerRadiusLimit = ORBIT_RADIUS_LIMITS.lower;
		camera.upperRadiusLimit = ORBIT_RADIUS_LIMITS.upper;
		// Espacio abierto: límites de beta permisivos, solo evitan el gimbal en los polos.
		camera.lowerBetaLimit = 0.05;
		camera.upperBetaLimit = Math.PI - 0.05;
		camera.wheelDeltaPercentage = 0.01;

		this._entries[1] = {
			name: "Sistema Solar",
			typeName: "ArcRotateCamera",
			camera,
			hint: () => "Arrastra para orbitar alrededor del Sol · rueda del mouse para acercar/alejar",
		};
	}

	/* --------------------- 3) Simulador de Carreras -------------------------- */

	private _buildRaceTrack(center: Vector3): void {
		const scene = this._scene;
		const root = new TransformNode("taller3-carreras", scene);
		this._trackCenter = center.clone();

		this._makeFloor("trackGrass", center, TRACK_RADIUS_X * 2 + 400, TRACK_RADIUS_Z * 2 + 400, new Color3(0.25, 0.5, 0.2), root);

		// Pista: segmentos planos siguiendo la elipse.
		const roadMat = this._makeMaterial("roadMat", new Color3(0.2, 0.2, 0.22));
		const segmentLength = (2 * Math.PI * Math.max(TRACK_RADIUS_X, TRACK_RADIUS_Z)) / TRACK_SEGMENTS + 25;
		for (let i = 0; i < TRACK_SEGMENTS; i++) {
			const angle = (i / TRACK_SEGMENTS) * Math.PI * 2;
			const cos = Math.cos(angle);
			const sin = Math.sin(angle);
			const segment = CreateBox(`road_${i}`, { width: TRACK_ROAD_WIDTH, depth: segmentLength, height: 4 }, scene);
			segment.position.set(center.x + TRACK_RADIUS_X * cos, 3, center.z + TRACK_RADIUS_Z * sin);
			segment.rotation.y = Math.atan2(-TRACK_RADIUS_X * sin, TRACK_RADIUS_Z * cos) + Math.PI / 2;
			segment.material = roadMat;
			segment.parent = root;
		}

		// Auto: chasis + cabina.
		const body = CreateBox("autoBody", { width: 42, height: 26, depth: 90 }, scene);
		body.position.set(center.x + TRACK_RADIUS_X, 5 + 13, center.z);
		body.material = this._makeMaterial("autoBodyMat", CAR_BODY_COLOR);
		body.parent = root;

		const cabin = CreateBox("autoCabin", { width: 34, height: 18, depth: 38 }, scene);
		cabin.position.set(0, 20, -8);
		cabin.material = this._makeMaterial("autoCabinMat", new Color3(0.15, 0.15, 0.2));
		cabin.parent = body;

		this._carBody = body;

		const camera = new FollowCamera("camara3-follow", new Vector3(center.x + TRACK_RADIUS_X, 150, center.z - 400), scene);
		camera.maxZ = CAMERA_MAX_Z;
		camera.lockedTarget = body;
		camera.radius = FOLLOW_RADIUS;
		camera.heightOffset = FOLLOW_HEIGHT_OFFSET;
		camera.rotationOffset = FOLLOW_ROTATION_OFFSET;
		camera.cameraAcceleration = FOLLOW_ACCELERATION;
		camera.maxCameraSpeed = FOLLOW_MAX_SPEED;

		this._entries[2] = {
			name: "Simulador de Carreras",
			typeName: "FollowCamera",
			camera,
			hint: () => "La cámara sigue sola al auto · arrastra para ajustar el ángulo de seguimiento",
		};
	}

	/* --------------------- 4) Skyline / Vista de Águila ---------------------- */

	private _buildSkyline(center: Vector3): void {
		const scene = this._scene;
		const root = new TransformNode("taller4-skyline", scene);
		const random = createRandom(SKYLINE_SEED);

		this._makeFloor(
			"cityFloor",
			center,
			SKYLINE_COLS * SKYLINE_SPACING + 300,
			SKYLINE_ROWS * SKYLINE_SPACING + 300,
			new Color3(0.3, 0.3, 0.33),
			root,
		);

		for (let r = 0; r < SKYLINE_ROWS; r++) {
			for (let c = 0; c < SKYLINE_COLS; c++) {
				const width = BUILDING_MIN_WIDTH + random() * (BUILDING_MAX_WIDTH - BUILDING_MIN_WIDTH);
				const depth = BUILDING_MIN_WIDTH + random() * (BUILDING_MAX_WIDTH - BUILDING_MIN_WIDTH);
				const height = BUILDING_MIN_HEIGHT + random() * (BUILDING_MAX_HEIGHT - BUILDING_MIN_HEIGHT);

				const building = CreateBox(`edificio_${r}_${c}`, { width, depth, height }, scene);
				building.position.set(
					center.x + (c - (SKYLINE_COLS - 1) / 2) * SKYLINE_SPACING + (random() - 0.5) * 40,
					1 + height / 2,
					center.z + (r - (SKYLINE_ROWS - 1) / 2) * SKYLINE_SPACING + (random() - 0.5) * 40,
				);
				const tone = 0.35 + random() * 0.4;
				building.material = this._makeMaterial(`edificioMat_${r}_${c}`, new Color3(tone * 0.9, tone * 0.95, tone * 1.1));
				building.parent = root;
			}
		}

		const camera = new FlyCamera("camara4-fly", center.add(FLY_START_OFFSET), scene);
		camera.maxZ = CAMERA_MAX_Z;
		camera.speed = FLY_SPEED;
		camera.rollCorrect = 10;
		camera.bankedTurn = true;
		camera.bankedTurnLimit = Math.PI / 3;
		camera.setTarget(new Vector3(center.x, 150, center.z));
		// La FlyCamera ya trae WASD por defecto (W/S avanza-retrocede, A/D lateral,
		// Q/E baja-sube). El roll/banking se aplica al girar con el mouse.

		this._entries[3] = {
			name: "Vista de Águila: Skyline",
			typeName: "FlyCamera",
			camera,
			hint: () => "WASD para volar, Q/E para bajar/subir · arrastra el mouse para rotar (con alabeo)",
		};
	}

	/* --------------------- 5) Galería de Esculturas -------------------------- */

	private _buildGallery(center: Vector3): void {
		const scene = this._scene;
		const root = new TransformNode("taller5-galeria", scene);

		this._makeFloor("galleryFloor", center, ROOM_SIZE, ROOM_SIZE, new Color3(0.75, 0.72, 0.65), root);

		const wallMat = this._makeMaterial("galleryWallMat", new Color3(0.85, 0.82, 0.75));
		const walls: { x: number; z: number; w: number; d: number }[] = [
			{ x: 0, z: ROOM_SIZE / 2, w: ROOM_SIZE, d: ROOM_WALL_THICKNESS },
			{ x: 0, z: -ROOM_SIZE / 2, w: ROOM_SIZE, d: ROOM_WALL_THICKNESS },
			{ x: ROOM_SIZE / 2, z: 0, w: ROOM_WALL_THICKNESS, d: ROOM_SIZE },
			{ x: -ROOM_SIZE / 2, z: 0, w: ROOM_WALL_THICKNESS, d: ROOM_SIZE },
		];
		walls.forEach((w, i) => {
			const wall = CreateBox(`galleryWall_${i}`, { width: w.w, depth: w.d, height: ROOM_WALL_HEIGHT }, scene);
			wall.position.set(center.x + w.x, 1 + ROOM_WALL_HEIGHT / 2, center.z + w.z);
			wall.material = wallMat;
			wall.parent = root;
		});

		const pedestalMat = this._makeMaterial("pedestalMat", new Color3(0.6, 0.6, 0.62));
		const sculptureSpots = [
			{ x: -150, z: -150 },
			{ x: 150, z: -150 },
			{ x: -150, z: 150 },
			{ x: 150, z: 150 },
			{ x: 0, z: 190 },
		];

		sculptureSpots.forEach((spot, i) => {
			const pedestal = CreateCylinder(`pedestal_${i}`, { diameter: PEDESTAL_DIAMETER, height: PEDESTAL_HEIGHT }, scene);
			pedestal.position.set(center.x + spot.x, 1 + PEDESTAL_HEIGHT / 2, center.z + spot.z);
			pedestal.material = pedestalMat;
			pedestal.parent = root;

			const top = new Vector3(center.x + spot.x, 1 + PEDESTAL_HEIGHT, center.z + spot.z);
			this._buildSculpture(i, top, root);
		});

		const camera = new DeviceOrientationCamera("camara5-deviceOrientation", new Vector3(center.x, GALLERY_EYE_HEIGHT, center.z), scene);
		camera.maxZ = CAMERA_MAX_Z;
		camera.speed = GALLERY_SPEED;
		camera.setTarget(new Vector3(center.x, GALLERY_EYE_HEIGHT, center.z + 200));
		// Fallback de escritorio: la DeviceOrientationCamera hereda de FreeCamera,
		// así que el mouse-look por arrastre ya viene incluido en sus inputs.
		// Si hay giroscopio, el input de orientación toma el control del giro.
		camera.keysUp.push(87);
		camera.keysDown.push(83);
		camera.keysLeft.push(65);
		camera.keysRight.push(68);

		this._entries[4] = {
			name: "Galería Virtual de Esculturas",
			typeName: "DeviceOrientationCamera",
			camera,
			hint: () =>
				this._gyroAvailable
					? "Giroscopio activo: mueve el dispositivo para mirar alrededor · WASD para caminar"
					: "Giroscopio no disponible: arrastra con el mouse para mirar · WASD para caminar",
		};
	}

	/** Esculturas hechas solo con primitivos, cada una distinta. */
	private _buildSculpture(index: number, top: Vector3, root: TransformNode): void {
		const scene = this._scene;

		switch (index % 5) {
			case 0: {
				// Toro dorado de pie.
				const torus = CreateTorus("escultura_toro", { diameter: 70, thickness: 14, tessellation: 32 }, scene);
				torus.position.set(top.x, top.y + 45, top.z);
				torus.rotation.x = Math.PI / 2;
				torus.material = this._makeMaterial("esculturaToroMat", new Color3(1, 0.78, 0.2));
				torus.parent = root;
				break;
			}
			case 1: {
				// Torre de esferas decrecientes.
				const mat = this._makeMaterial("esculturaEsferasMat", new Color3(0.25, 0.55, 0.95));
				let y = top.y;
				for (const d of [46, 32, 20]) {
					const sphere = CreateSphere(`escultura_esfera_${d}`, { diameter: d, segments: 16 }, scene);
					sphere.position.set(top.x, y + d / 2, top.z);
					sphere.material = mat;
					sphere.parent = root;
					y += d;
				}
				break;
			}
			case 2: {
				// Torre de cajas giradas.
				const mat = this._makeMaterial("esculturaCajasMat", new Color3(0.9, 0.25, 0.2));
				for (let i = 0; i < 4; i++) {
					const box = CreateBox(`escultura_caja_${i}`, { size: 34 }, scene);
					box.position.set(top.x, top.y + 17 + i * 34, top.z);
					box.rotation.y = i * 0.35;
					box.material = mat;
					box.parent = root;
				}
				break;
			}
			case 3: {
				// Columna con esfera.
				const column = CreateCylinder("escultura_columna", { diameter: 20, height: 80 }, scene);
				column.position.set(top.x, top.y + 40, top.z);
				column.material = this._makeMaterial("esculturaColumnaMat", new Color3(0.2, 0.75, 0.4));
				column.parent = root;
				const orb = CreateSphere("escultura_orbe", { diameter: 36, segments: 16 }, scene);
				orb.position.set(top.x, top.y + 98, top.z);
				orb.material = column.material;
				orb.parent = root;
				break;
			}
			default: {
				// Esfera con anillo inclinado (mini-Saturno).
				const mat = this._makeMaterial("esculturaSaturnoMat", new Color3(0.65, 0.35, 0.9));
				const sphere = CreateSphere("escultura_saturno", { diameter: 40, segments: 16 }, scene);
				sphere.position.set(top.x, top.y + 35, top.z);
				sphere.material = mat;
				sphere.parent = root;
				const ring = CreateTorus("escultura_anillo", { diameter: 70, thickness: 6, tessellation: 32 }, scene);
				ring.position.copyFrom(sphere.position);
				ring.rotation.z = 0.5;
				ring.material = mat;
				ring.parent = root;
				break;
			}
		}
	}

	/* ------------------------------ UI y control ----------------------------- */

	private _createUI(): void {
		this._ui = AdvancedDynamicTexture.CreateFullscreenUI("tallerCamarasUI", true, this._scene);

		const panel = new Rectangle("tallerPanel");
		panel.width = "420px";
		panel.adaptHeightToChildren = true;
		panel.cornerRadius = 8;
		panel.thickness = 1;
		panel.color = "#FFFFFF55";
		panel.background = "#000000AA";
		panel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
		panel.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
		panel.left = "12px";
		panel.top = "-12px";
		this._ui.addControl(panel);

		const text = new TextBlock("tallerTexto");
		text.color = "white";
		text.fontSize = 13;
		text.fontFamily = "Consolas, monospace";
		text.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
		text.textVerticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
		text.textWrapping = true;
		text.resizeToFit = true;
		text.paddingLeft = "14px";
		text.paddingRight = "14px";
		text.paddingTop = "10px";
		text.paddingBottom = "10px";
		text.lineSpacing = "3px";
		panel.addControl(text);

		this._uiText = text;
		this._updateUI();
	}

	private _updateUI(): void {
		if (!this._uiText) {
			return;
		}

		const lines = ["TALLER DE CÁMARAS — teclas 1 a 5", ""];
		this._entries.forEach((entry, i) => {
			const marker = i === this._activeIndex ? "▶" : " ";
			lines.push(`${marker} [${i + 1}] ${entry.name} · ${entry.typeName}`);
		});

		const active = this._entries[this._activeIndex];
		if (active) {
			lines.push("", active.hint());
		}

		this._uiText.text = lines.join("\n");
	}

	private _setupListeners(): void {
		const scene = this._scene;
		const canvas = scene.getEngine().getRenderingCanvas();

		// Teclas 1-5 (fila superior y teclado numérico).
		this._keyListener = (ev: KeyboardEvent) => {
			const match = /^(Digit|Numpad)([1-5])$/.exec(ev.code);
			if (match) {
				this._switchTo(parseInt(match[2], 10) - 1);
			}
		};
		window.addEventListener("keydown", this._keyListener);

		// Pointer lock al hacer click, solo en modo FPS (tecla 1).
		if (canvas) {
			this._pointerDownListener = () => {
				if (this._activeIndex === 0 && !document.pointerLockElement) {
					canvas.requestPointerLock();
				}
			};
			canvas.addEventListener("pointerdown", this._pointerDownListener);
		}

		// Detección de giroscopio: si nunca llega un evento con datos, se asume
		// escritorio y la UI de la cámara 5 indica usar el mouse.
		this._orientationListener = (ev: DeviceOrientationEvent) => {
			if (ev.alpha !== null || ev.beta !== null || ev.gamma !== null) {
				this._gyroAvailable = true;
				if (this._orientationListener) {
					window.removeEventListener("deviceorientation", this._orientationListener);
					this._orientationListener = null;
				}
				if (this._activeIndex === 4) {
					this._updateUI();
				}
			}
		};
		window.addEventListener("deviceorientation", this._orientationListener);
	}

	private _switchTo(index: number): void {
		if (index === this._activeIndex || !this._entries[index]) {
			return;
		}

		const scene = this._scene;

		// Un solo attachControl activo a la vez: se suelta la cámara actual
		// (incluida la cámara original de la plantilla en el primer cambio).
		scene.activeCamera?.detachControl();
		this._entries[this._activeIndex]?.camera.detachControl();

		// Al salir del modo FPS se libera el pointer lock automáticamente.
		if (document.pointerLockElement) {
			document.exitPointerLock();
		}

		const next = this._entries[index].camera;
		scene.activeCamera = next;
		next.attachControl(true);

		this._activeIndex = index;
		this._updateUI();
	}

	private _cleanup(): void {
		if (this._keyListener) {
			window.removeEventListener("keydown", this._keyListener);
			this._keyListener = null;
		}
		if (this._orientationListener) {
			window.removeEventListener("deviceorientation", this._orientationListener);
			this._orientationListener = null;
		}
		const canvas = this._scene.getEngine().getRenderingCanvas();
		if (canvas && this._pointerDownListener) {
			canvas.removeEventListener("pointerdown", this._pointerDownListener);
			this._pointerDownListener = null;
		}
		if (document.pointerLockElement) {
			document.exitPointerLock();
		}
		this._ui?.dispose();
		this._ui = null;
		this._uiText = null;
		// Mallas, cámaras, materiales y luces se liberan con el dispose de la escena.
	}
}
