import type { WorkloadInput } from "./types";

export interface WorkloadTemplate {
  id: string;
  label: string;
  tagline: string;
  category: "campus" | "startup";
  workload: WorkloadInput;
}

/**
 * Built-in 24-hour traffic curve templates (hours 00:00 → 23:00, req/s).
 * Designed around realistic ABES Engineering College & incubation-cell startups.
 */
export const WORKLOAD_TEMPLATES: WorkloadTemplate[] = [
  {
    id: "college-erp",
    label: "College ERP",
    tagline: "Attendance, marks & fee portal peaking 9 AM–4 PM",
    category: "campus",
    workload: {
      name: "College ERP Portal",
      templateId: "college-erp",
      users: 500,
      trafficCurve: [
        6, 4, 3, 3, 4, 8, 22, 58, 125, 180, 165, 150, 110, 145, 172, 160, 120,
        75, 48, 36, 28, 22, 15, 9,
      ],
      storageGb: 250,
      dataOutGb: 120,
      needsOsControl: false,
      dataOnCampus: true,
      preferredVmSize: "auto",
    },
  },
  {
    id: "food-delivery",
    label: "Food Delivery",
    tagline: "Sharp lunch (12–2 PM) & dinner (7–10 PM) order spikes",
    category: "startup",
    workload: {
      name: "CampusBites Food Delivery",
      templateId: "food-delivery",
      users: 1200,
      trafficCurve: [
        45, 25, 15, 10, 10, 14, 24, 52, 85, 95, 115, 220, 340, 310, 160, 95,
        110, 150, 240, 380, 360, 290, 180, 90,
      ],
      storageGb: 180,
      dataOutGb: 400,
      needsOsControl: false,
      dataOnCampus: false,
      preferredVmSize: "auto",
    },
  },
  {
    id: "edtech-live",
    label: "EdTech Live Class",
    tagline: "Evening live streaming & quiz surges (6–10 PM)",
    category: "startup",
    workload: {
      name: "EduStream Live Classes",
      templateId: "edtech-live",
      users: 800,
      trafficCurve: [
        18, 12, 8, 6, 8, 15, 32, 48, 62, 70, 68, 72, 65, 68, 78, 95, 140, 210,
        285, 300, 275, 220, 110, 42,
      ],
      storageGb: 600,
      dataOutGb: 900,
      needsOsControl: true,
      dataOnCampus: false,
      preferredVmSize: "auto",
    },
  },
  {
    id: "research-lab",
    label: "Campus Research Lab",
    tagline: "Steady ML/data batch runs with on-campus datasets",
    category: "campus",
    workload: {
      name: "AI Research Lab Cluster",
      templateId: "research-lab",
      users: 120,
      trafficCurve: [
        95, 90, 88, 85, 85, 92, 105, 128, 155, 185, 210, 220, 195, 205, 215,
        200, 180, 160, 145, 130, 118, 110, 102, 98,
      ],
      storageGb: 1000,
      dataOutGb: 300,
      needsOsControl: true,
      dataOnCampus: true,
      preferredVmSize: "auto",
    },
  },
  {
    id: "ecommerce-sale",
    label: "E-Commerce Flash Sale",
    tagline: "Extreme midday flash-sale burst (12–2 PM) over low baseline",
    category: "startup",
    workload: {
      name: "FlashKart Sale Event",
      templateId: "ecommerce-sale",
      users: 2500,
      trafficCurve: [
        30, 22, 18, 15, 16, 20, 35, 55, 85, 110, 145, 320, 550, 490, 260, 140,
        115, 125, 155, 190, 205, 160, 95, 50,
      ],
      storageGb: 350,
      dataOutGb: 800,
      needsOsControl: false,
      dataOnCampus: false,
      preferredVmSize: "auto",
    },
  },
];

export const DEFAULT_TEMPLATE = WORKLOAD_TEMPLATES[1]; // Food Delivery shows elasticity & SLA breaches vividly!

export function getTemplateById(id?: string): WorkloadTemplate | undefined {
  if (!id) return undefined;
  return WORKLOAD_TEMPLATES.find((t) => t.id === id);
}
