import { makeAutoObservable, observable, runInAction } from "mobx"
import { conn } from "./devices"

// Video goes house -> dashboard over WebRTC (peer-to-peer). SignalR is used only for signaling:
//   dashboard: RequestCameraStream(cameraId)        -> house: CameraStreamRequested(dashId, cameraId)
//   house:     SendWebRtcSignal(dash, cam, "offer") -> dashboard: ReceiveWebRtcSignal(houseId, cam, "offer", payload)
//   dashboard: SendWebRtcSignal(house, cam, "answer") ... both sides exchange "ice"
//   dashboard: StopCameraStream(cameraId)            -> house: CameraStreamStopped(dashId, cameraId)
// payload = JSON {sid, data}. sid identifies one streaming session, so late signals of an old session are ignored.
const rtcConfig = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] }

class Camera {
    streams = {}   // cameraId -> MediaStream
    statuses = {}  // cameraId -> 'connecting' | 'live' | 'error'
    errors = {}    // cameraId -> error message
    _peers = new Map() // cameraId -> { pc, houseId, cameraId, sid, queue }

    constructor() {
        makeAutoObservable(this, { streams: observable.shallow, _peers: false }, { autoBind: true })
        conn.on("ReceiveWebRtcSignal", this._onSignal)
        conn.on("CameraStreamError", (cameraId, message) => this._fail(cameraId, message))
        conn.on("HouseDisconnected", () => Object.keys(this.statuses).forEach(id => this.stop(id, false)))
    }

    start(cameraId) {
        if (this.statuses[cameraId] && this.statuses[cameraId] !== 'error') return
        if (conn.state !== 'Connected') return this._fail(cameraId, 'not connected to server')
        this.statuses[cameraId] = 'connecting'
        delete this.errors[cameraId]
        conn.invoke("RequestCameraStream", cameraId).catch(err => this._fail(cameraId, err.message))
    }

    stop(cameraId, notifyHouse = true) {
        this._peers.get(cameraId)?.pc.close()
        this._peers.delete(cameraId)
        delete this.streams[cameraId]
        delete this.statuses[cameraId]
        if (notifyHouse && conn.state === 'Connected')
            conn.invoke("StopCameraStream", cameraId).catch(() => {})
    }

    _fail(cameraId, message) {
        this.stop(cameraId)
        this.statuses[cameraId] = 'error'
        this.errors[cameraId] = message
    }

    _onSignal(houseId, cameraId, type, payload) {
        if (this.statuses[cameraId] !== 'connecting' && this.statuses[cameraId] !== 'live') return // not watching
        const { sid, data } = JSON.parse(payload)
        if (type === 'error') return this._fail(cameraId, data) // e.g. camera is off / no webcam
        let peer = this._peers.get(cameraId)
        if (type === 'offer') { // a new session always starts with an offer from the house
            peer?.pc.close()
            peer = this._createPeer(houseId, cameraId, sid)
        }
        if (!peer || peer.sid !== sid) return
        // handle signals of one session in order (ICE may arrive while the offer is still being applied)
        peer.queue = peer.queue
            .then(() => this._handleSignal(peer, type, data))
            .catch(err => this._peers.get(cameraId) === peer && this._fail(cameraId, err.message))
    }

    async _handleSignal(peer, type, data) {
        switch (type) {
            case 'offer':
                await peer.pc.setRemoteDescription(data)
                await peer.pc.setLocalDescription(await peer.pc.createAnswer())
                await this._send(peer, 'answer', peer.pc.localDescription)
                break
            case 'ice':
                await peer.pc.addIceCandidate(data)
                break
            default:
                console.warn('unknown WebRTC signal', type)
        }
    }

    _createPeer(houseId, cameraId, sid) {
        const pc = new RTCPeerConnection(rtcConfig)
        const peer = { pc, houseId, cameraId, sid, queue: Promise.resolve() }
        pc.onicecandidate = e => e.candidate && this._send(peer, 'ice', e.candidate).catch(() => {})
        pc.ontrack = e => runInAction(() => {
            this.streams[cameraId] = e.streams[0]
            this.statuses[cameraId] = 'live'
        })
        pc.onconnectionstatechange = () => {
            if (pc.connectionState === 'failed' && this._peers.get(cameraId) === peer)
                this._fail(cameraId, 'video connection failed')
        }
        this._peers.set(cameraId, peer)
        return peer
    }

    _send(peer, type, data) {
        return conn.invoke("SendWebRtcSignal", peer.houseId, peer.cameraId, type, JSON.stringify({ sid: peer.sid, data }))
    }
}

export default new Camera()
