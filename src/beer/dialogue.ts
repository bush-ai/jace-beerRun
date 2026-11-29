export const dialogueCategories = {
  mook: [
    "Mook, milk the clock.",
    "Who paid off Mook?",
    "Mook's on the take.",
    "Two percent effort, Mook.",
    "Mook, where's my cut?",
    "Milk money went missing.",
    "Mook sold us out.",
    "Mook's got two jobs.",
    "Call Mook's lawyer.",
    "Mook, you're too easy.",
    "Mook's negotiating with cows.",
    "The milkman's been compromised.",
    "Mook, hand over the keys.",
    "Mook's invoice looks suspicious.",
    "Check Mook's offshore accounts.",
  ],
  sas: [
    "Sas, you alive?",
    "Sas already blacked out.",
    "Sas drank the evidence.",
    "Sas, that's my beer.",
    "Sas is the designated drinker.",
    "Sas, stop encouraging me.",
    "Sas knows a guy.",
    "Never give Sas authority.",
    "Sas, we're being investigated.",
    "Sas started the problem.",
    "Sas, we're not insured.",
    "Sas, delete the footage.",
    "Somebody check Sas's pulse.",
    "Sas, you're my lawyer.",
    "Sas was never sober.",
  ],
  jerry: [
    "Jerry, it's not rigged.",
    "Jerry's filing another complaint.",
    "Jerry, put Lucille down.",
    "Jerry's calling the commissioner.",
    "Jerry, nobody got screwed.",
    "Steelers lost? Shocking.",
    "Jerry, check the tape.",
    "Jerry wants another investigation.",
    "Jerry, lower your voice.",
    "Jerry's typing a manifesto.",
    "Jerry, we're on camera.",
    "Jerry's demanding a recount.",
    "Jerry, blame the refs.",
    "Jerry, it's just scrims.",
    "Jerry, you're not the GM.",
  ],
  sweegy: [
    "Sweegy, draw something useful.",
    "Sweegy, who approved that fit?",
    "Swag Season got postponed.",
    "Sweegy, put the clipboard down.",
    "Sweegy's coaching from Pinterest.",
    "Sweegy, we're down 0-3.",
    "That's your strategy, Sweegy?",
    "Sweegy, you're being traded.",
    "Sweegy's got another hoodie.",
    "Sweegy, where's the gameplay?",
  ],
  fear: [
    "Fear wants HOW much?",
    "Lou, that's not happening.",
    "The price went up? AGAIN?",
    "Fear's got surge pricing.",
    "Lou's negotiating against herself.",
    "Another Fear reunion?",
    "Put Fear on installments.",
    "Fear's contract needs therapy.",
    "Lou, I'm not Brinks.",
    "Fear just sent another invoice.",
  ],
  jace: [
    "Trade everybody. Keep the beer.",
    "This round's tax deductible.",
    "I'm working remotely. From Miami.",
    "Somebody call Nikki Numbers.",
    "The Brinks truck is empty.",
    "I can't fire myself.",
    "This counts as scouting.",
    "We lost? Drop new merch.",
    "I answer to absolutely nobody.",
    "I'm putting Bush on Craigslist.",
    "Emergency owners meeting. Again.",
    "Nobody tell the sponsors.",
    "We're rebuilding. Again.",
    "Bush C needs Bush D.",
    "Where's my golden parachute?",
    "I should've stayed golfing.",
    "Tell Gush we're hiring.",
    "The roster can wait.",
    "I'm the damn Mad King.",
    "Put that on my tab.",
    "Another beer, another buyout.",
    "I need an exit strategy.",
    "This is elite leadership.",
    "My accountant drinks too.",
    "Promote the beer to GM.",
  ],
} as const

const entries = Object.entries(dialogueCategories).flatMap(([category, lines]) =>
  lines.map(line => ({category, line})),
)
export const dialogue = entries.map(entry => entry.line)

export function createDialogueDeck(random = Math.random) {
  let remaining: typeof entries = []
  let previousCategory: string | undefined
  return () => {
    if (!remaining.length) {
      remaining = [...entries]
      for (let i = remaining.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1))
        ;[remaining[i], remaining[j]] = [remaining[j], remaining[i]]
      }
    }
    let index = remaining.findIndex(entry => entry.category !== previousCategory)
    if (index === -1) index = 0
    const [chosen] = remaining.splice(index, 1)
    previousCategory = chosen.category
    return chosen.line
  }
}
