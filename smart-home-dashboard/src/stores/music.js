import { makeAutoObservable } from "mobx"

// Music player state, shared by every music widget.
//
// For now this is display-only: the library is a local placeholder and playback is simulated
// with a timer — nothing is sent to the house. To plug in a real streaming server later, replace
// `placeholderSource` with an object of the same shape (e.g. backed by REST/SignalR) and call
// its play/pause/seek from the actions below; the UI only talks to this store.
const placeholderSource = {
  getLibrary: async () => [
    { id: 't1', title: 'Morning Light', artist: 'Home Sessions', duration: 214 },
    { id: 't2', title: 'Slow Rivers', artist: 'The Quiet Rooms', duration: 187 },
    { id: 't3', title: 'Kitchen Radio', artist: 'Demo Ensemble', duration: 243 },
    { id: 't4', title: 'Evening Breeze', artist: 'Home Sessions', duration: 201 },
  ],
}

class MusicStore {
  tracks = []
  index = 0
  playing = false
  position = 0 // seconds
  _timer = null

  constructor(source = placeholderSource) {
    makeAutoObservable(this, { _timer: false })
    this.source = source
    this.load()
  }

  async load() {
    const tracks = await this.source.getLibrary()
    this.setTracks(tracks)
  }

  setTracks(tracks) {
    this.tracks = tracks
  }

  get current() {
    return this.tracks[this.index] ?? null
  }

  play() {
    if (!this.current) return
    this.playing = true
    clearInterval(this._timer)
    this._timer = setInterval(() => this.tick(), 1000)
  }

  pause() {
    this.playing = false
    clearInterval(this._timer)
  }

  toggle() {
    this.playing ? this.pause() : this.play()
  }

  tick() {
    if (!this.current) return
    if (this.position + 1 >= this.current.duration) this.next()
    else this.position += 1
  }

  next() {
    this.go(1)
  }

  prev() {
    // like most players: restart the song unless we're at its very beginning
    if (this.position > 3) this.position = 0
    else this.go(-1)
  }

  go(step) {
    if (!this.tracks.length) return
    this.index = (this.index + step + this.tracks.length) % this.tracks.length
    this.position = 0
  }
}

export default new MusicStore()
