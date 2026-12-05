import { readFileSync, writeFileSync } from 'node:fs'
import { buildEmotionDataset, parseNrcVad } from '../src/domain/emotion-placement'
import { wordList } from './word-list'

const NRC_PATH = 'data-raw/nrc-vad/NRC-VAD-Lexicon-v2.1/NRC-VAD-Lexicon-v2.1.txt'

const dataset = buildEmotionDataset(wordList, parseNrcVad(readFileSync(NRC_PATH, 'utf8')))
writeFileSync('src/data/emotions.json', JSON.stringify(dataset, null, 2) + '\n')

const counts: Record<string, string[]> = {}
for (const { id, placement } of dataset.emotions) {
  const key = placement.method === 'nrc' ? placement.zone : 'unplaced'
  ;(counts[key] ??= []).push(id)
}
for (const [zone, ids] of Object.entries(counts)) console.log(`${zone} ${ids.length}: ${ids.join(', ')}`)
