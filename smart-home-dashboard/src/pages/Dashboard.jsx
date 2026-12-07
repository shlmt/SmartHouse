import { Grid } from "@mui/material"
import SoftBox from "components/SoftBox"
import { inject, observer } from "mobx-react"
import Actuator from "my-components/Actuator"
import CameraCard from "my-components/CameraCard"
import Clock from "my-components/Clock"
import Meter from "my-components/Meter"
import Weather from "my-components/Weather"

const actuatorsTypes = ['light','air conditioner','camera']
const actuatorsStates = {
  'light':{tmp:['1000','7000'],power:['40','80']},
  'air conditioner':{mode:['cool','warm'],tmp:['12','38'],fun:['0','5'],isTurbo:['true','false']}
}

const Dashboard=({devicesStore,authStore})=>{
    const hasCameras = devicesStore.cameras.length>0

    return(<>
        <SoftBox display='flex' flexDirection={{xs:"column-reverse", md:"column"}} >
          <SoftBox>
            <div style={{marginTop:3,display:'flex',alignItems:"center",flexWrap:'wrap',gap:'15px'}}>
              <Clock />
              {authStore?.user?.coordinates && <Weather coordinates={authStore.user.coordinates}/>}
            </div>
          </SoftBox>
          <SoftBox>
            <SoftBox mt={3}>
            <Grid container spacing={3} paddingBottom={3}>
              {/* top row: cameras + meters (like the Soft UI "Smart Home" layout) */}
              {hasCameras &&
                <Grid item xs={12} lg={7}>
                  <CameraCard cameras={devicesStore.cameras} notifyChange={devicesStore.causeDeviceUpdate} />
                </Grid>}
              {devicesStore.meters.length>0 &&
                <Grid item xs={12} lg={hasCameras ? 5 : 12}>
                  <Grid container spacing={3}>
                    {devicesStore.meters.map(m=>
                      <Grid item xs={12} sm={4} lg={hasCameras ? 12 : 4} key={m.id}><Meter meter={m}/></Grid>
                    )}
                  </Grid>
                </Grid>}

              {devicesStore.actuators?.length>0 && <>
                  {['light','air conditioner'].map(type=>{
                    return <Grid item xs={12} md={6} xl={3} key={type}>
                      <Actuator
                        key={type}
                        icon={type.split(' ')[0]}
                        name={type}
                        actuators={devicesStore.actuators.filter(a=>a.name==type)}
                        notifyChange={devicesStore.causeDeviceUpdate}
                        notifyChangeAll={devicesStore.causeActuatorUpdateAll}
                        initStatus={actuatorsStates[type]}
                      />
                    </Grid>
                  })}
                  <Grid item xs={12} md={6} xl={3} key='other'>
                    <Actuator
                      key='other'
                      icon='home_mini_rounded'
                      name='other'
                      actuators={devicesStore.actuators.filter(a=>!(actuatorsTypes.find(type=>type==a.name)))}
                      notifyChange={devicesStore.causeDeviceUpdate}
                      notifyChangeAll={devicesStore.causeActuatorUpdateAll}
                    />
                  </Grid></>
              }
              </Grid>
            </SoftBox>
          </SoftBox>
        </SoftBox> 
    </>)
}

export default inject('devicesStore','authStore')(observer(Dashboard))