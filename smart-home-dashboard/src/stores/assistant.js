import axios from 'axios'
import { makeAutoObservable, runInAction, reaction } from 'mobx'
import auth from './auth'
import devices from './devices'
import tasksStore from './scheduleTasksStore'
import scenariosStore from './scenarios'

export const MAX_INPUT = 2000
const MAX_HISTORY = 20
const PREF_KEY = 'assistant.autoApproveLowRisk'
const opts = { withCredentials: true, validateStatus: () => true }
const SCENARIO_KINDS = ['create_scenario', 'set_scenario_enabled', 'run_scenario', 'delete_scenario']
const SCHEDULE_KINDS = ['create_schedule', 'delete_schedule']

let nextId = 1
const uid = () => `m${Date.now()}-${nextId++}`

// Assistant chat. The server is stateless: the visible history is sent every time.
// Action cards are proposals only; nothing runs until confirm().
class AssistantStore {
    open = false
    unread = false
    messages = [] // { id, role, content, steps, actions, suggestions, pages, error }
    sending = false
    status = null
    statusLoaded = false
    autoApproveLowRisk = false
    busyActions = {} // actionId -> true while confirm/reject is in flight
    dismissed = {} // actionId -> true
    expired = {} // actionId -> true (404 on confirm)

    constructor() {
        makeAutoObservable(this)
        try { this.autoApproveLowRisk = localStorage.getItem(PREF_KEY) === 'true' } catch { /* ignore */ }
        this.restore()
        reaction(() => auth.isLoggedIn, (loggedIn) => {
            if (!loggedIn) this.reset()
            else this.restore()
        })
    }

    get userKey() { return `assistant.chat.${auth.user?.id ?? 'anon'}` }

    restore() {
        try {
            const raw = JSON.parse(sessionStorage.getItem(this.userKey) ?? 'null')
            if (raw?.messages) {
                this.messages = raw.messages
                this.dismissed = raw.dismissed ?? {}
                this.expired = raw.expired ?? {}
            }
        } catch { /* ignore */ }
    }

    persist() {
        try {
            if (!auth.isLoggedIn) return
            sessionStorage.setItem(this.userKey, JSON.stringify({
                messages: this.messages.slice(-60), dismissed: this.dismissed, expired: this.expired,
            }))
        } catch { /* ignore */ }
    }

    reset() {
        this.messages = []
        this.dismissed = {}
        this.expired = {}
        this.busyActions = {}
        this.sending = false
        this.open = false
        this.unread = false
        this.status = null
        this.statusLoaded = false
        try { sessionStorage.removeItem(this.userKey) } catch { /* ignore */ }
    }

    setOpen = (open) => {
        this.open = open
        if (open) {
            this.unread = false
            this.loadStatus()
        }
    }

    setAutoApprove = (value) => {
        this.autoApproveLowRisk = value
        try { localStorage.setItem(PREF_KEY, String(value)) } catch { /* ignore */ }
    }

    newChat = () => {
        if (this.sending) return
        this.messages = []
        this.dismissed = {}
        this.expired = {}
        try { sessionStorage.removeItem(this.userKey) } catch { /* ignore */ }
    }

    loadStatus = async () => {
        const res = await axios.get('/Assistant/status', opts)
        runInAction(() => {
            if (res?.status === 200) this.status = res.data
            this.statusLoaded = true
        })
    }

    // state of a card as the user sees it
    cardState = (card) => {
        if (card.status === 'executed' || card.status === 'failed') return card.status
        if (this.dismissed[card.id]) return 'dismissed'
        if (this.expired[card.id] || new Date(card.expiresAt).getTime() <= Date.now()) return 'expired'
        return 'pending'
    }

    // plain text history for the server; cards are appended as bracketed outcome lines
    serialize = () => this.messages
        .filter(m => !m.error && m.content)
        .slice(-MAX_HISTORY)
        .map(m => {
            let content = m.content
            if (m.role === 'assistant' && m.actions?.length) {
                const lines = m.actions.map(card => {
                    const s = this.cardState(card)
                    const what = s === 'executed' ? 'approved and executed'
                        : s === 'failed' ? `failed: ${card.result ?? 'unknown error'}`
                        : s === 'dismissed' ? 'dismissed by the user'
                        : s === 'expired' ? 'expired'
                        : 'still awaiting approval'
                    return `[action "${card.title}": ${what}]`
                })
                content = `${content}\n${lines.join('\n')}`
            }
            return { role: m.role, content: content.slice(0, MAX_INPUT) }
        })

    send = async (text) => {
        const content = (text ?? '').trim().slice(0, MAX_INPUT)
        if (!content || this.sending) return
        this.messages.push({ id: uid(), role: 'user', content })
        await this.request()
    }

    retry = async () => {
        if (this.sending) return
        const last = this.messages[this.messages.length - 1]
        if (last?.error) this.messages.pop()
        if (this.messages[this.messages.length - 1]?.role === 'user') await this.request()
    }

    request = async () => {
        this.sending = true
        const res = await axios.post('/Assistant/chat',
            { messages: this.serialize(), autoApproveLowRisk: this.autoApproveLowRisk }, opts)
        runInAction(() => {
            this.sending = false
            if (res?.status === 200 && res.data) {
                const d = res.data
                this.messages.push({
                    id: uid(), role: 'assistant', content: d.reply ?? '',
                    steps: d.steps ?? [], actions: d.actions ?? [], suggestions: d.suggestions ?? [], pages: d.pages ?? [],
                })
                if (!this.open) this.unread = true
                d.actions?.filter(a => a.status === 'executed').forEach(this.refreshFor)
            } else {
                const fallback = !res ? 'Could not reach the server. Check your connection and try again.'
                    : res.status === 401 ? 'Your session has expired. Please sign in again.'
                    : 'Something went wrong. Please try again.'
                this.messages.push({ id: uid(), role: 'assistant', content: res?.data?.message ?? fallback, error: true })
                if (res?.status === 503) this.loadStatus()
            }
            this.persist()
        })
    }

    refreshFor = (card) => {
        if (SCHEDULE_KINDS.includes(card.kind)) tasksStore.fetchTasks()
        if (SCENARIO_KINDS.includes(card.kind)) scenariosStore.fetchScenarios()
    }

    findCard = (id) => {
        for (const m of this.messages) {
            const card = m.actions?.find(a => a.id === id)
            if (card) return card
        }
    }

    confirm = async (id) => {
        const card = this.findCard(id)
        if (!card || this.busyActions[id] || this.cardState(card) !== 'pending') return
        this.busyActions[id] = true
        const res = await axios.post(`/Assistant/actions/${encodeURIComponent(id)}/confirm`, null, opts)
        runInAction(() => {
            delete this.busyActions[id]
            if (res?.status === 200 && res.data) {
                Object.assign(card, res.data)
                if (card.status === 'executed') this.refreshFor(card)
            } else if (res?.status === 404) {
                this.expired[id] = true
            } else {
                card.status = 'failed'
                card.result = res?.data?.message ?? 'Could not reach the server. Nothing was changed that we know of; check your home before retrying.'
            }
            this.persist()
        })
    }

    reject = async (id) => {
        const card = this.findCard(id)
        if (!card || this.busyActions[id] || this.cardState(card) !== 'pending') return
        this.busyActions[id] = true
        this.dismissed[id] = true
        await axios.post(`/Assistant/actions/${encodeURIComponent(id)}/reject`, null, opts)
        runInAction(() => {
            delete this.busyActions[id]
            this.persist()
        })
    }

    get houseOnline() { return this.status?.houseOnline ?? devices.houseConnected }
}

const assistantStore = new AssistantStore()
export default assistantStore
