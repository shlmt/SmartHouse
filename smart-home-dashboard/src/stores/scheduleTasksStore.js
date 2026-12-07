import axios from 'axios'
import { makeAutoObservable, runInAction } from "mobx"
import alert from "./alert"
import { normalizeTask } from "my-components/schedule/scheduleUtils"

// axios base URL + error interceptor are configured in stores/auth.js.
// That interceptor swallows errors and resolves to undefined, so a missing response = failure.
const ok = res => res && res.status >= 200 && res.status < 300

class ScheduledTaskStore {
    tasks = []
    loading = false
    loaded = false
    saving = false

    constructor() {
        makeAutoObservable(this)
    }

    fetchTasks = async () => {
        this.loading = true
        const res = await axios.get('/ScheduledTasks', { withCredentials: true })
        runInAction(() => {
            this.loading = false
            if (ok(res)) {
                this.tasks = (res.data ?? []).map(normalizeTask)
                this.loaded = true
            }
            else alert.addAlert({ message: "Couldn't load scheduled tasks", color: 'error' })
        })
    }

    // create or update; returns true on success
    saveTask = async (task) => {
        this.saving = true
        const isNew = !task.id || task.id === '0'
        const res = isNew
            ? await axios.post('/ScheduledTasks', { ...task, id: '0' }, { withCredentials: true })
            : await axios.put('/ScheduledTasks', task, { withCredentials: true })
        runInAction(() => { this.saving = false })
        if (!ok(res)) {
            alert.addAlert({ message: "Couldn't save the task", color: 'error' })
            return false
        }
        alert.addAlert({ message: isNew ? 'Task scheduled' : 'Task updated', color: 'success', seconds: 3 })
        await this.fetchTasks()
        return true
    }

    deleteTask = async (id) => {
        const res = await axios.delete(`/ScheduledTasks/${id}`, { withCredentials: true })
        if (!ok(res)) {
            alert.addAlert({ message: "Couldn't delete the task", color: 'error' })
            return false
        }
        runInAction(() => { this.tasks = this.tasks.filter(t => t.id !== id) })
        alert.addAlert({ message: 'Task deleted', color: 'info', seconds: 3 })
        return true
    }
}

export default new ScheduledTaskStore()
