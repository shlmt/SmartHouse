import * as signalR from "@microsoft/signalr"
import { makeAutoObservable, when } from "mobx"
import auth from "./auth"
import Actuator from "../models/Actuator"
import alert from "./alert"
import { isMusic, isSensor } from "my-components/deviceMeta"

const url = (process.env.REACT_APP_API_URL ?? "https://localhost:7231") + "/systemHub"
const conn = new signalR.HubConnectionBuilder()
            .withUrl(url, { withCredentials:true })
            .withAutomaticReconnect()
            .build()

const withoutNulls = obj => Object.fromEntries(Object.entries(obj ?? {}).filter(([_, value]) => value !== null))

class Devices {
    _actuators = []
    _meters = []
    houseConnected = false

   constructor() {
        makeAutoObservable(this) 
        when(()=>auth.isLoggedIn,
            ()=>conn.start().then(() => {
                conn.invoke("connectDashboard")
                
                conn.on("Connected", (message) => {
                    console.log("dashboardConnected:",message)
                })
                conn.on("ReceiveInitData", (data) => this.setHouseData(data))
                conn.on("HouseConnected", (data) => this.setHouseData(data))
                conn.on("HouseDisconnected", () => this.setHouseConnected(false))
                conn.on("ReceiveMessage", (message) => {
                    console.log(`ReceiveMessage: ${message}`)
                })
                conn.on("Auth Error", (message) => {
                    auth.isLoggedIn = false
                    console.error("Auth Error:", message)
                })      
                conn.on("Error", (message) => {
                    alert.addAlert({message:'Error: '+message,color:'error'})
                })      
                        
                conn.on("ReceiveDataChangeNotification", (action, type, device) => { 
                    if (device.id) switch(action){
                        case "Add":
                            this[type.toLowerCase()+'s'].push(device)
                            break
                            case "Remove":
                                this[type.toLowerCase() + 's'] = this[type.toLowerCase() + 's'].filter(d => d.id !== device.id)
                                break
                            case "Update":
                                const index = this[type.toLowerCase() + 's'].findIndex(d => d.id === device.id)
                                if (index !== -1) {
                                    const list = this[type.toLowerCase() + 's']
                                    const prev = list[index]
                                    const next = { ...prev, ...withoutNulls(device) }
                                    if (prev.status || device.status)
                                        next.status = { ...prev.status, ...withoutNulls(device.status) }
                                    list[index] = next
                                }                                                                break
                        default:
                            console.log("Error ReceiveDataChangeNotification: Unknown action :",action)                        
                    }
                })

                conn.on("RecieveActuatorChangeAll",(name,isOn,status)=>{
                    this.actuators = this.actuators.map(a=>{
                        return a.name == name ? 
                        {
                            ...a,
                            status: {...a.status, ...withoutNulls(status)},
                            isOn: isOn!=null ? isOn : a.isOn
                        }
                        : a
                    })
                })

                conn.on("NotifySensorAlert",(sensor,room,msg)=>{
                    alert.addAlert({message:`Warning: ${sensor} in ${room??'house'}. ${msg}`,color:'warning',seconds:null})
                })
            }).catch(err => console.error('connection error: '+err))
        )
    }

    set actuators(actuators){
        this._actuators = actuators
    }

    get actuators(){
        return this._actuators
    }

    set meters(meters){
        this._meters = meters
    }

    get meters(){
        return this._meters
    }

    setHouseData(data) {
        this.actuators = data?.actuators ?? []
        this.meters = data?.meters ?? []
        this.houseConnected = true
    }

    setHouseConnected(connected) {
        this.houseConnected = connected
    }

    // devices the user can switch / schedule (not cameras, which have their own widget, and not sensors)
    get controllables() {
        return this.actuators.filter(device => device.name.toLowerCase() !== 'camera' && !isSensor(device.name))
    }

    get musicPlayers() {
        return this.actuators.filter(device => isMusic(device.name))
    }

    // read-only devices
    get sensors() {
        return this.actuators.filter(device => isSensor(device.name))
    }

    // rooms that have controllable devices or sensors
    get rooms() {
        return [...new Set([...this.controllables, ...this.sensors].map(a => a.room).filter(Boolean))]
    }

    // device types with their devices, e.g. [{type:'light', devices:[...]}]
    get actuatorTypes() {
        const types = [...new Set(this.controllables.map(a => a.name))]
        return types.map(type => ({ type, devices: this.controllables.filter(a => a.name === type) }))
    }

    get cameras() {
        return this.actuators.filter(device => device.name.toLowerCase() === 'camera')
    }

    get lightActuators() {
        return this.actuators.filter(device => device.name.toLowerCase() === 'light')
    }

    causeDeviceUpdate = (device,type,action="add") => {
        if(type.toLowerCase()=='actuator') {
            let d = new Actuator(device)
            if(d instanceof Actuator && conn.state=='Connected')
                conn?.invoke("NotifyActuatorChange", action, device)
                    .catch(err => console.error('NotifyActuatorChange error: '+err))
        }
        else {
            if(conn.state=='Connected')
                conn?.invoke("NotifyMeterChange", action, type, device)
                    .catch(err => console.error('NotifyMeterChange error: '+err))
        }       
    }

    causeActuatorUpdateAll = (name,isOn,status=null) => {
        if(conn.state=='Connected' && name!='')
            conn?.invoke("NotifyActuatorChangeAll", name, isOn, status)
                .catch(err => console.error('NotifyActuatorChangeAll error: '+err))
    }
}

export { conn }
export default new Devices()