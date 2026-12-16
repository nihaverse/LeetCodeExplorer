import { BarChart3, LayoutDashboard, Users } from "lucide-react";

export const NAV_ITEMS = [
  { title: "Profile dashboard", icon: LayoutDashboard, to: "/dashboard" },
  { title: "Compare users", icon: Users, to: "/compare" },
  { title: "Visual insights", icon: BarChart3, to: "/insights" },
];
