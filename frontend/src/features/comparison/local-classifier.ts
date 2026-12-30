import { labels_fromDomain_store, type Rating } from '../visit/visit-slice'

type Label = (typeof labels_fromDomain_store)[number]
type TrainingClass = { explanation: string; observations: string[] }

const examples_fromDomain_store: Record<Label, TrainingClass> = {
  'Normal wear': {
    explanation: 'gradual surface wear from ordinary use',
    observations: [
      'Light scuffs on the threshold from foot traffic',
      'Paint faded over time in direct sunlight',
      'Small superficial scratches on the worktop finish',
      'Carpet pile flattened along a busy path',
      'Finish worn thin from routine cleaning',
      'Dull surface near frequently used handles',
      'Gradual fading and slight discoloration',
      'Minor rubbing marks on the trim',
      'Light scratches and worn paint on drawer fronts',
      'Fabric faded from sunlight',
      'Floor finish looks dull after years of use',
      'Small scuffs along the skirting board',
      'Fine scratch on a polished finish',
      'Scuff and slight abrasion at the threshold',
      'Faint stain on an aging counter',
    ],
  },
  Damage: {
    explanation: 'physical damage beyond routine wear',
    observations: [
      'Deep gouge from an impact on the wood',
      'Carpet has a cigarette burn near the sofa',
      'Cracked glass panel with pieces missing',
      'Punched a hole through the plaster',
      'Tile shattered after a heavy impact',
      'Melted surface with a deep burn',
      'Large holes drilled through the partition',
      'Screen torn off its mounting',
      'Shelf snapped under a heavy load',
      'Mirror broken with fragments missing',
      'Fitting pulled away leaving holes in plaster',
      'Handle snapped and panel torn during forced entry',
      'Heavy dents from a collision',
      'Shattered and smashed beyond repair',
      'Chipped edge after dropping a tool',
    ],
  },
  Maintenance: {
    explanation: 'a possible fault or safety issue to inspect',
    observations: [
      'Water leak around the plumbing seal',
      'Vent motor barely runs and needs service',
      'Appliance shuts down during a cycle',
      'Loose electrical socket moves under pressure',
      'Water stain below a leaking pipe',
      'Slow drain and persistent drip under the sink',
      'Pump shuts off unexpectedly',
      'Safety alarm missing from its bracket',
      'Black mould spots around a wet window',
      'Extractor wheel turns slowly and makes noise',
      'Faucet drip caused by a failed seal',
      'Loose handrail requires tightening',
      'Persistent leak and damp patch',
      'Motor stopped working and requires servicing',
      'Clogged drain and intermittent electrical fault',
    ],
  },
}

function terms(text_fromNote_store: string) {
  return (text_fromNote_store.toLowerCase().match(/[a-z]{3,}/g) ?? []).filter(
    (term_fromText_store) =>
      !/^(the|and|for|with|from|after|during|has|its|into|off|under|are|near|around|below|over|away|looks|along|through|used|leaving|small|large|only|when|above|frequently|years|room)$/.test(
        term_fromText_store,
      ),
  )
}

const vocabulary_fromTraining_store = new Set<string>()
const classes_fromTraining_store = labels_fromDomain_store.map((label_fromList_store) => {
  const tokens_fromExamples_store =
    examples_fromDomain_store[label_fromList_store].observations.flatMap(terms)
  const counts_fromTokens_store = new Map<string, number>()
  for (const token_fromList_store of tokens_fromExamples_store) {
    vocabulary_fromTraining_store.add(token_fromList_store)
    counts_fromTokens_store.set(
      token_fromList_store,
      (counts_fromTokens_store.get(token_fromList_store) ?? 0) + 1,
    )
  }
  return {
    label: label_fromList_store,
    counts: counts_fromTokens_store,
    total: tokens_fromExamples_store.length,
  }
})

export function suggestDecline(
  notes_fromVisit_store: string[],
  previous_fromVisit_store: Rating,
  current_fromVisit_store: Rating,
) {
  const phrases_fromNotes_store = notes_fromVisit_store.flatMap((text_fromNote_store) =>
    text_fromNote_store
      .split(/[.;,!\n]|\bbut\b/i)
      .filter(
        (phrase_fromNote_store) =>
          !/\b(no|not|never|without|fixed|repaired|resolved)\b/i.test(
            phrase_fromNote_store,
          ),
      ),
  )
  const evidence_fromNotes_store = phrases_fromNotes_store
    .flatMap(terms)
    .filter((term_fromNote_store) =>
      vocabulary_fromTraining_store.has(term_fromNote_store),
    )
  if (!evidence_fromNotes_store.length) return
  const ranked_fromModel_store = classes_fromTraining_store
    .map((entry_fromModel_store) => {
      const score_fromEvidence_store = evidence_fromNotes_store.reduce(
        (sum_fromTerms_store, term_fromNote_store) =>
          sum_fromTerms_store +
          Math.log(
            ((entry_fromModel_store.counts.get(term_fromNote_store) ?? 0) + 1) /
              (entry_fromModel_store.total + vocabulary_fromTraining_store.size),
          ),
        0,
      )
      return { ...entry_fromModel_store, score: score_fromEvidence_store }
    })
    .sort(
      (first_fromList_store, second_fromList_store) =>
        second_fromList_store.score - first_fromList_store.score,
    )
  const [winner_fromModel_store, runnerUp_fromModel_store] = ranked_fromModel_store
  if (
    !winner_fromModel_store ||
    !runnerUp_fromModel_store ||
    winner_fromModel_store.score - runnerUp_fromModel_store.score < Math.log(1.5)
  )
    return
  const clue_fromEvidence_store = phrases_fromNotes_store
    .find((phrase_fromNote_store) =>
      terms(phrase_fromNote_store).some(
        (term_fromNote_store) =>
          (winner_fromModel_store.counts.get(term_fromNote_store) ?? 0) >
          (runnerUp_fromModel_store.counts.get(term_fromNote_store) ?? 0),
      ),
    )
    ?.trim()
  if (!clue_fromEvidence_store) return
  const label_fromWinner_store = winner_fromModel_store.label
  const excerpt_fromNote_store =
    clue_fromEvidence_store.length > 100
      ? clue_fromEvidence_store.slice(0, 97) + '...'
      : clue_fromEvidence_store
  return {
    label: label_fromWinner_store,
    rating: current_fromVisit_store,
    source: 'On-device model',
    reason: `The rating fell from ${String(previous_fromVisit_store)} to ${String(current_fromVisit_store)}. "${excerpt_fromNote_store}" suggests ${examples_fromDomain_store[label_fromWinner_store].explanation}.`,
  }
}
