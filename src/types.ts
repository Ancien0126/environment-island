export type LayerId = 'fish.bay' | 'forest.slope' | 'agri.terrace' | 'air.qingdao' | 'fish.turbidity' | (string & {});
export interface RecordValue { year: number; value: number | null; unit: string; region: string; source: string; method?: string; reportYear?: number; validAreaM2?: number; cells?: CellValue[] }
export interface CellValue { cellId: string; value: number | null; validAreaM2: number }
export interface LayerData { id: LayerId; title: string; unit: string; region: string; status: 'verified' | 'missing' | 'demo'; description: string; records: RecordValue[]; sourceUrl: string; gaps: string[]; boundary?: {source: string; version: string; sha256: string; crs: string}; comparison?: LayerData }
export interface Resolution { selectedYear: number; sourceYear: number | null; record: RecordValue | null; fallback: boolean }
export interface VisualState { id: LayerId; selectedYear: number; sourceYear: number | null; available: boolean; enabled: boolean; fishCount?: number; treeCounts?: Record<string, number | null>; terraceCounts?: Record<string, number | null>; airHazeStrength?: number; waterHazeStrength?: number }
export interface LayerConfig { id: LayerId; name: string; region: string; icon: string; kind: 'fish'|'forest'|'terrace'|'air'|'water'; file: string; defaultVisible: boolean; range?: [number, number] }
export type Vec3 = [number, number, number];
export interface Slot { position: Vec3; rotation: Vec3; scale: Vec3 }
export interface GridCell { cellId: string; slots: Slot[] }
export interface IslandManifest {
  version: string; assets: { island: string; fish: string; tree: string; terrace: string };
  camera: { position: Vec3; target: Vec3; minDistance?: number; maxDistance?: number };
  scene: { background: string; ambientColor: string; ambientIntensity: number; sunColor: string; sunIntensity: number; sunPosition: Vec3 };
  fish: { min: Vec3; max: Vec3; scale: Vec3 };
  grids: { forest: GridCell[]; terrace: GridCell[] };
  hotspots: { id: LayerId; position: Vec3; label: string }[];
}
