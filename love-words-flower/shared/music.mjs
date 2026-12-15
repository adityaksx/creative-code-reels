export const tracks = {
  november: { title: 'November', file: 'november.mp3', duration: 161.541 },
  moonlight: { title: 'Moonlight', file: 'Moonlight.mp3', duration: 213.995 },
  tareefan: { title: 'Tareefan', file: 'Tareefan.mp3', duration: 206.811 },
  parshawan: { title: 'Parshawan', file: 'Parshawan.mp3', duration: 175.595 },
}

export const clipLengths = [30, 40, 50]
export const defaultMusic = { track: 'november', start: 0, length: 30 }

export function lastClipStart(duration, length) {
  return Math.max(0, Math.floor(duration - length))
}
