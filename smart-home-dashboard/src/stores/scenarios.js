import axios from 'axios'
import { makeAutoObservable, runInAction } from "mobx"
import alert from "./alert"
import { conn } from "./devices"

// axios base URL + error interceptor are configured in stores/auth.js.
// That interceptor swallows errors and resolves to undefined, so a missing response = failure.
const ok = res => res && res.status >= 200 && res.status < 300

// Scenarios = trigger-based automations. The server stores them; the house evaluates and runs them,
// reports each run ("ScenarioRan") and what its triggers currently see ("ReceiveEnvironment").
class ScenariosStore {
    scenarios = []
    environment = null // { temp, humidity, wind, raining, night, sunrise, sunset, people, manual } | null
    loading = false
    loaded = false
    saving = false

    constructor() {
        makeAutoObservable(this)
        conn.on("ScenarioRan", this.onRan)
        conn.on("ReceiveEnvironment", this.setEnvironment)
        conn.on("HouseDisconnected", () => this.setEnvironment(null))
    }

    // all values cross the wire as strings
    setEnvironment = (env) => {
        const number = v => (v === '' || v == null ? null : Number(v))
        this.environment = env && {
            manual: env.manual === 'true',
            raining: env.raining === 'true',
            night: env.night === 'true',
            temp: number(env.temp),
            humidity: number(env.humidity),
            wind: number(env.wind),
            people: number(env.people),
            sunrise: env.sunrise ? new Date(env.sunrise) : null,
            sunset: env.sunset ? new Date(env.sunset) : null,
        }
    }

    onRan = (id, name, at, runCount, message) => {
        const scenario = this.scenarios.find(s => s.id === id)
        if (scenario) {
            scenario.lastTriggeredAt = at
            scenario.runCount = runCount
        }
        if (message) alert.addAlert({ message: `${name}: ${message}`, color: 'warning', seconds: null })
        else alert.addAlert({ message: `Scenario ran: ${name}`, color: 'info', icon: 'bolt', seconds: 4 })
    }

    fetchScenarios = async () => {
        this.loading = true
        const res = await axios.get('/Scenarios', { withCredentials: true })
        runInAction(() => {
            this.loading = false
            if (ok(res)) {
                this.scenarios = res.data ?? []
                this.loaded = true
            }
            else alert.addAlert({ message: "Couldn't load scenarios", color: 'error' })
        })
    }

    // create or update; returns true on success
    saveScenario = async (scenario) => {
        this.saving = true
        const isNew = !scenario.id
        const res = isNew
            ? await axios.post('/Scenarios', scenario, { withCredentials: true })
            : await axios.put(`/Scenarios/${scenario.id}`, scenario, { withCredentials: true })
        runInAction(() => {
            this.saving = false
            if (!ok(res)) return
            if (isNew) this.scenarios.push(res.data)
            else this.scenarios = this.scenarios.map(s => s.id === res.data.id ? res.data : s)
        })
        if (!ok(res)) {
            alert.addAlert({ message: "Couldn't save the scenario", color: 'error' })
            return false
        }
        alert.addAlert({ message: isNew ? 'Scenario added' : 'Scenario updated', color: 'success', seconds: 3 })
        return true
    }

    setEnabled = async (scenario, enabled) => {
        scenario.isEnabled = enabled // optimistic
        const res = await axios.put(`/Scenarios/${scenario.id}/enabled`, enabled,
            { withCredentials: true, headers: { 'Content-Type': 'application/json' } })
        if (ok(res)) return true
        runInAction(() => { scenario.isEnabled = !enabled })
        alert.addAlert({ message: "Couldn't update the scenario", color: 'error' })
        return false
    }

    deleteScenario = async (id) => {
        const res = await axios.delete(`/Scenarios/${id}`, { withCredentials: true })
        if (!ok(res)) {
            alert.addAlert({ message: "Couldn't remove the scenario", color: 'error' })
            return false
        }
        runInAction(() => { this.scenarios = this.scenarios.filter(s => s.id !== id) })
        alert.addAlert({ message: 'Scenario removed', color: 'info', seconds: 3 })
        return true
    }

    // ask the house to run the actions now, whatever the trigger says
    runNow = (id) => {
        if (conn.state !== 'Connected') return
        conn.invoke("RunScenario", id).catch(err => console.error('RunScenario error: ' + err))
    }
}

export default new ScenariosStore()
