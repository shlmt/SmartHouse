import CreditCard from "examples/Icons/CreditCard";
import Profile from "pages/Profile";
import Billing from "pages/Billing";
import Dashboard from "pages/Dashboard";
import { AutoGraphRounded, BoltRounded, DashboardRounded, Person4Rounded, Schedule } from "@mui/icons-material";
import ScheduleTasks from "pages/ScheduleTasks";
import Scenarios from "pages/Scenarios";

const routes = [
    {
      type: "collapse",
      name: "Dashboard",
      key: "dashboard",
      route: "/dashboard",
      icon: <DashboardRounded size="12px" />,
      component: <Dashboard/>,
      noCollapse: true,
    },
    {
      type: "collapse",
      name: "Schedule",
      key: "schedule",
      route: "/schedule",
      icon: <Schedule size="12px" />,
      component: <ScheduleTasks/>,
      noCollapse: true,
      pro: true,
    },
    {
      type: "collapse",
      name: "Scenario",
      key: "scenario",
      route: "/scenario",
      icon: <BoltRounded size="12px" />,
      component: <Scenarios/>,
      noCollapse: true,
      pro: true,
    },
    {
      type: "collapse",
      name: "History",
      key: "history",
      route: "/history",
      icon: <AutoGraphRounded size="12px" />,
      component: <>history</>,
      noCollapse: true,
      pro: true,
    },
    { type: "title", title: "Account", key: "account-pages" },
    {
      type: "collapse",
      name: "Profile",
      key: "profile",
      route: "/profile",
      icon: <Person4Rounded size="12px" />,
      component: <Profile/>,
      noCollapse: true,
    },
    {
      type: "collapse",
      name: "Billing",
      key: "billing",
      route: "/billing",
      icon: <CreditCard size="12px" />,
      component: <Billing/>,
      noCollapse: true,
      pro: true,
    }
  ];  

export default routes;
