import type { StreamLabels } from '@/features/streams/utils/stream-labels';

// Playback payloads key nodes by cameraId/stageId; the label helper wants id.
// Siblings: the stream's stages, the stage's cameras, the event's streams
// (granted and for sale).

interface PlayerCamera { cameraId: string; name: string | null; priority: number }
interface PlayerStage { stageId: string; name: string | null; position: number }
interface PlayerStream { id: string; title: string | null; position?: number }

export function playerCameraName(labels: StreamLabels, cam: PlayerCamera, siblings: readonly PlayerCamera[]): string {
  const node = (c: PlayerCamera) => ({ id: c.cameraId, name: c.name, priority: c.priority });
  return labels.camera(node(cam), siblings.map(node));
}

export function playerStageName(labels: StreamLabels, stage: PlayerStage, siblings: readonly PlayerStage[]): string {
  const node = (s: PlayerStage) => ({ id: s.stageId, name: s.name, position: s.position });
  return labels.stage(node(stage), siblings.map(node));
}

export function streamTitle(labels: StreamLabels, s: PlayerStream, siblings: readonly PlayerStream[]): string {
  const node = (x: PlayerStream) => ({ id: x.id, title: x.title, position: x.position ?? 0 });
  return labels.stream(node(s), siblings.map(node));
}
