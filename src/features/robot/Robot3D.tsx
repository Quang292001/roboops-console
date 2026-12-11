import { Canvas, useFrame } from '@react-three/fiber'
import { Grid, OrbitControls } from '@react-three/drei'
import { useRef } from 'react'
import type { Group } from 'three'
import type { RobotKind, RobotStatus } from '../../core/types.ts'

const STATUS_COLOR: Record<RobotStatus, string> = {
  active: '#36c5a8',
  idle: '#8a93a6',
  charging: '#5aa9ff',
  paused: '#f4b740',
  error: '#ef5b6b',
  offline: '#4a5160',
}

/** Smoothly interpolate towards the latest joint angles between telemetry ticks. */
function useLerpRotation(ref: React.RefObject<Group | null>, axis: 'x' | 'y' | 'z', target: number) {
  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    g.rotation[axis] += (target - g.rotation[axis]) * Math.min(1, dt * 8)
  })
}

function Arm({ joints, color }: { joints: number[]; color: string }) {
  const base = useRef<Group>(null)
  const shoulder = useRef<Group>(null)
  const elbow = useRef<Group>(null)
  const wrist = useRef<Group>(null)
  const [j0 = 0, j1 = 0, j2 = 0, j3 = 0, j4 = 0] = joints
  useLerpRotation(base, 'y', j0)
  useLerpRotation(shoulder, 'z', j1)
  useLerpRotation(elbow, 'z', j2)
  useLerpRotation(wrist, 'z', j3 + j4 * 0.5)

  const metal = <meshStandardMaterial color="#c9d1dd" metalness={0.6} roughness={0.35} />
  return (
    <group>
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.55, 0.65, 0.3, 32]} />
        <meshStandardMaterial color="#2a3140" />
      </mesh>
      <group ref={base} position={[0, 0.3, 0]}>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.3, 0.35, 0.5, 24]} />
          {metal}
        </mesh>
        <group ref={shoulder} position={[0, 0.55, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.2, 0.2, 0.45, 20]} />
            <meshStandardMaterial color={color} />
          </mesh>
          <mesh position={[0, 0.7, 0]}>
            <boxGeometry args={[0.22, 1.4, 0.22]} />
            {metal}
          </mesh>
          <group ref={elbow} position={[0, 1.4, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.16, 0.16, 0.38, 20]} />
              <meshStandardMaterial color={color} />
            </mesh>
            <mesh position={[0.55, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <boxGeometry args={[0.16, 1.1, 0.16]} />
              {metal}
            </mesh>
            <group ref={wrist} position={[1.1, 0, 0]}>
              <mesh>
                <sphereGeometry args={[0.13, 20, 20]} />
                <meshStandardMaterial color={color} />
              </mesh>
              <mesh position={[0.2, -0.08, 0.07]}>
                <boxGeometry args={[0.28, 0.05, 0.05]} />
                {metal}
              </mesh>
              <mesh position={[0.2, -0.08, -0.07]}>
                <boxGeometry args={[0.28, 0.05, 0.05]} />
                {metal}
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  )
}

function Amr({ speed, color }: { speed: number; color: string }) {
  const lidar = useRef<Group>(null)
  const body = useRef<Group>(null)
  useFrame((state, dt) => {
    if (lidar.current) lidar.current.rotation.y += dt * (1 + speed * 6)
    if (body.current) body.current.position.y = 0.25 + Math.sin(state.clock.elapsedTime * 12) * 0.006 * speed
  })
  return (
    <group ref={body} position={[0, 0.25, 0]}>
      <mesh>
        <boxGeometry args={[1.6, 0.35, 1.1]} />
        <meshStandardMaterial color="#c9d1dd" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.2, 0]}>
        <boxGeometry args={[1.5, 0.05, 1.0]} />
        <meshStandardMaterial color="#2a3140" />
      </mesh>
      <mesh position={[0.81, 0, 0]}>
        <boxGeometry args={[0.02, 0.12, 0.9]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} />
      </mesh>
      {[-0.55, 0.55].map((x) =>
        [-0.56, 0.56].map((z) => (
          <mesh key={`${x}${z}`} position={[x, -0.18, z]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 0.08, 20]} />
            <meshStandardMaterial color="#111" />
          </mesh>
        )),
      )}
      <group ref={lidar} position={[0.5, 0.32, 0]}>
        <mesh>
          <cylinderGeometry args={[0.1, 0.1, 0.12, 20]} />
          <meshStandardMaterial color="#111" />
        </mesh>
        <mesh position={[0.1, 0, 0]}>
          <boxGeometry args={[0.04, 0.04, 0.04]} />
          <meshStandardMaterial color="#ef5b6b" emissive="#ef5b6b" />
        </mesh>
      </group>
    </group>
  )
}

export default function Robot3D({ kind, joints, speed, status }: { kind: RobotKind; joints: number[]; speed: number; status: RobotStatus }) {
  const color = STATUS_COLOR[status]
  return (
    <Canvas camera={{ position: kind === 'arm' ? [4.6, 3.4, 4.8] : [2.4, 1.8, 2.6], fov: 45 }} dpr={[1, 2]}>
      <color attach="background" args={['#0f141c']} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[4, 6, 3]} intensity={1.4} />
      <pointLight position={[-3, 2, -2]} intensity={6} color={color} />
      {kind === 'arm' ? <Arm joints={joints} color={color} /> : <Amr speed={speed} color={color} />}
      <Grid args={[10, 10]} cellColor="#253041" sectionColor="#35445c" fadeDistance={14} infiniteGrid />
      <OrbitControls enablePan={false} minDistance={2} maxDistance={9} target={[0, kind === 'arm' ? 1.4 : 0.2, 0]} />
    </Canvas>
  )
}
