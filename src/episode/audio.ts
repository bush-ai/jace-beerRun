const sequences = {
  ring:[740,0,740,980], pick:[440,660], offer:[330,440,660],
  deal:[392,494,587,784], overpay:[880,740,110], low:[440,220,110], bluff:[660,190,100], ignore:[520,715,550,900],
}
export type Cue = keyof typeof sequences

export function playCue(context:AudioContext,cue:Cue,destination:AudioNode=context.destination) {
  void context.resume().catch(()=>{})
  sequences[cue].forEach((frequency,index)=>{
    if (!frequency) return
    const start = context.currentTime+index*.1
    const voice = context.createOscillator()
    const volume = context.createGain()
    voice.type = cue==='ring'?'triangle':'square'
    voice.frequency.value = frequency
    volume.gain.setValueAtTime(.028,start)
    volume.gain.exponentialRampToValueAtTime(.001,start+.12)
    voice.connect(volume)
    volume.connect(destination)
    voice.start(start)
    voice.stop(start+.13)
  })
}
