/* 3D 씬 공통 인터페이스 — 메인 슬라이드·Contact에서 사용 */
export interface SceneController {
  /** true일 때만 렌더 루프를 돈다 (안 보이는 슬라이드는 멈춤) */
  setActive(active: boolean): void
  /** 휠·스크롤 한 번에 해당하는 자극 (dy = deltaY) — 별가루·회전 */
  pulse(dy: number): void
  /** 사용자가 누르거나 끄는 중이면 true (스와이프로 슬라이드 넘김 방지) */
  isBusy(): boolean
  dispose(): void
}

export type ScenePoint = [x: number, y: number]
