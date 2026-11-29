export const dialogue = [
  "Mook's getting minimum wage.",
  "Milk ain't paying bills.",
  "Mook, you're benched.",
  "Someone milk Mook.",
  "Mook wants WHAT?",
  "Coach Mook is cooked.",
  "Put Mook on layaway.",
  "Mook's got the keys?",
  "Mook, fetch another.",
  "Mook's contract expired.",
  "Sas calls this hydration.",
  "Sas, hold my beer.",
  "Sas is a liability.",
  "Sas started without me.",
  "Where the hell's Sas?",
  "Sas drank the budget.",
  "Sas is still awake?",
  "Sas, you're buying.",
  "Never trust Sas sober.",
  "Sas, we need bail.",
  "Jerry's crying again.",
  "Steelers still suck, Jerry.",
  "Jerry, stay in Jersey.",
  "Jerry wants a recount.",
  "Nobody asked, Jerry.",
  "Jerry's got another theory.",
  "Jerry, mute your mic.",
  "Jerry's off the rails.",
  "Jerry, call the Steelers.",
  "Jerry needs supervision.",
  "Sweegy's coaching sober?",
  "Fire Sweegy immediately.",
  "Sweegy drew THAT up?",
  "Sweegy's playbook is blank.",
  "Sweegy, lose the clipboard.",
  "Sweegy's fashion over fundamentals.",
  "Sweegy needs a timeout.",
  "Who's coaching this circus?",
  "Sweegy, explain yourself.",
  "Sweegy called a timeout?",
  "Fear ain't cheap.",
  "Lou raised the price.",
  "Fear wants another bag.",
  "Return of the bill.",
  "Lou's got the keys.",
  "Fear is inevitable.",
  "Who paid for Fear?",
  "Fear just doubled.",
  "Lou runs this place.",
  "The price went up.",
  "I'm the damn GM.",
  "Trade the whole roster.",
  "Jace has left town.",
  "Another round, another roster.",
  "Where's my Brinks truck?",
  "Put it on Bush.",
  "I'm taking PTO.",
  "Jace gone MIA.",
  "This is a business expense.",
  "We don't need practice.",
  "Nobody answers to me.",
  "I'm golfing tomorrow.",
  "Merch sales look great.",
  "Bush is a dynasty.",
  "Who's paying these players?",
  "That's above my paygrade.",
  "Send it to accounting.",
  "Call an owners meeting.",
  "I own this circus.",
  "Another beer, another crisis.",
] as const

export function createDialogueDeck(random = Math.random) {
  let remaining: string[] = []
  let previous: string | undefined
  return () => {
    if (!remaining.length) {
      remaining = [...dialogue]
      for (let i = remaining.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1))
        ;[remaining[i], remaining[j]] = [remaining[j], remaining[i]]
      }
      if (remaining[remaining.length - 1] === previous) {
        ;[remaining[0], remaining[remaining.length - 1]] = [remaining[remaining.length - 1], remaining[0]]
      }
    }
    previous = remaining.pop()!
    return previous
  }
}
