export const DRONE_VOICINGS = [
  { key: 'root', label: 'Root' },
  { key: 'rootFifth', label: 'Root + 5th' },
  { key: 'major', label: 'Major' },
  { key: 'minor', label: 'Minor' },
] as const;

export type DroneVoicing = (typeof DRONE_VOICINGS)[number]['key'];

export function voicingLabel(voicing: DroneVoicing): string {
  return DRONE_VOICINGS.find((v) => v.key === voicing)?.label ?? voicing;
}
