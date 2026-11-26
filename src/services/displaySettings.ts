export type DisplaySettings = {
  logoDataUrls: (string | null)[]
  logoSize: number
  captureSeconds: number
  wheelSpeed: number
  spinSeconds: number
  winnerDisplaySeconds: number
  showWinnerList: boolean
  backgroundMusicEnabled: boolean
  backgroundMusicName: string | null
}

export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  logoDataUrls: [null, null, null],
  logoSize: 92,
  captureSeconds: 3.6,
  wheelSpeed: 60,
  spinSeconds: 8,
  winnerDisplaySeconds: 5,
  showWinnerList: true,
  backgroundMusicEnabled: false,
  backgroundMusicName: null,
}

export function displaySettingsKey(eventId: string) {
  return `lucky-blossom:display-settings:${eventId}`
}

export function readDisplaySettings(eventId: string): DisplaySettings {
  try {
    const stored = localStorage.getItem(displaySettingsKey(eventId))
    if (!stored) return DEFAULT_DISPLAY_SETTINGS
    const parsed = JSON.parse(stored) as Partial<DisplaySettings> & { logoDataUrl?: string | null }
    const savedLogos = Array.isArray(parsed.logoDataUrls) ? parsed.logoDataUrls : [parsed.logoDataUrl ?? null]
    return {
      logoDataUrls: [0, 1, 2].map((index) => typeof savedLogos[index] === 'string' ? savedLogos[index] as string : null),
      logoSize: typeof parsed.logoSize === 'number' ? Math.max(40, Math.min(220, parsed.logoSize)) : DEFAULT_DISPLAY_SETTINGS.logoSize,
      captureSeconds: typeof parsed.captureSeconds === 'number' ? Math.max(1, Math.min(10, parsed.captureSeconds)) : DEFAULT_DISPLAY_SETTINGS.captureSeconds,
      wheelSpeed: typeof parsed.wheelSpeed === 'number' ? Math.max(10, Math.min(180, parsed.wheelSpeed)) : DEFAULT_DISPLAY_SETTINGS.wheelSpeed,
      spinSeconds: typeof parsed.spinSeconds === 'number' ? Math.max(3, Math.min(30, parsed.spinSeconds)) : DEFAULT_DISPLAY_SETTINGS.spinSeconds,
      winnerDisplaySeconds: typeof parsed.winnerDisplaySeconds === 'number' ? Math.max(0, Math.min(30, parsed.winnerDisplaySeconds)) : DEFAULT_DISPLAY_SETTINGS.winnerDisplaySeconds,
      showWinnerList: typeof parsed.showWinnerList === 'boolean' ? parsed.showWinnerList : DEFAULT_DISPLAY_SETTINGS.showWinnerList,
      backgroundMusicEnabled: typeof parsed.backgroundMusicEnabled === 'boolean' ? parsed.backgroundMusicEnabled : DEFAULT_DISPLAY_SETTINGS.backgroundMusicEnabled,
      backgroundMusicName: typeof parsed.backgroundMusicName === 'string' ? parsed.backgroundMusicName : null,
    }
  } catch {
    return DEFAULT_DISPLAY_SETTINGS
  }
}

export function saveDisplaySettings(eventId: string, settings: DisplaySettings) {
  localStorage.setItem(displaySettingsKey(eventId), JSON.stringify(settings))
}
