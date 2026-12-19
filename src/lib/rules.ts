import type { DeploymentModel, ServiceModel } from "./types";

export interface RuleDefinition {
  id: string;
  category: "deployment" | "service";
  priority: number;
  outcome: DeploymentModel | ServiceModel;
  title: string;
  condition: string;
  rationale: string;
}

/**
 * Complete rule catalog used BOTH by the recommendation engine and the
 * "How we decide" page (/how-we-decide) so documentation never drifts from code.
 */
export const DECISION_RULES: RuleDefinition[] = [
  // --- Deployment Model Rules (evaluated top to bottom) ---
  {
    id: "DEP-1",
    category: "deployment",
    priority: 1,
    outcome: "Private",
    title: "Data on campus + steady traffic",
    condition:
      "Data must stay on campus is checked AND peak-to-average traffic ratio ≤ 2.5× (and peak ≤ 280 req/s).",
    rationale:
      "When compliance requires keeping data on premises and demand is predictable, a dedicated Private Cloud (campus data center) satisfies data residency without needing public burst capacity.",
  },
  {
    id: "DEP-2",
    category: "deployment",
    priority: 2,
    outcome: "Hybrid",
    title: "Data on campus + bursty traffic",
    condition:
      "Data must stay on campus is checked AND (peak-to-average traffic ratio > 2.5× OR peak > 280 req/s).",
    rationale:
      "Sensitive records remain safely inside the campus Private Cloud while stateless web/API tiers burst into the Public Cloud during traffic spikes to avoid buying idle servers.",
  },
  {
    id: "DEP-3",
    category: "deployment",
    priority: 3,
    outcome: "Community",
    title: "Shared academic / institution workload",
    condition:
      "Data does NOT have to stay strictly on campus AND the workload uses an academic/shared template (College ERP or Campus Research Lab).",
    rationale:
      "Multiple colleges or departments share similar compliance needs, exam spikes, and software stacks—a Community Cloud pools infrastructure costs across institutions.",
  },
  {
    id: "DEP-4",
    category: "deployment",
    priority: 4,
    outcome: "Public",
    title: "General startup / commercial workload",
    condition:
      "Default rule when data does not need to stay on campus and the workload is not a shared academic portal.",
    rationale:
      "Public Cloud offers zero upfront hardware cost, pay-as-you-go billing, and instant elasticity for fast-moving startups like those in the ABES incubation cell.",
  },

  // --- Service Model Rules (evaluated top to bottom) ---
  {
    id: "SVC-1",
    category: "service",
    priority: 1,
    outcome: "IaaS",
    title: "OS-level control required",
    condition: "Needs OS-level control is checked.",
    rationale:
      "Only IaaS grants root SSH access, custom kernels, bespoke runtimes, and fine-grained firewall/networking rules. PaaS and SaaS abstract the OS away.",
  },
  {
    id: "SVC-2",
    category: "service",
    priority: 2,
    outcome: "SaaS",
    title: "SaaS is the cheapest cloud option",
    condition:
      "OS-level control is NOT required AND SaaS (₹150/user/month) has a strictly lower monthly total than IaaS (On-Demand, Reserved, Mixed) and PaaS.",
    rationale:
      "With zero infrastructure to manage and the lowest monthly bill on the ABES Cloud rate card, SaaS maximizes developer velocity for small-to-moderate user bases with heavy traffic.",
  },
  {
    id: "SVC-3",
    category: "service",
    priority: 3,
    outcome: "PaaS",
    title: "PaaS is cheapest or within 10% of best IaaS",
    condition:
      "OS-level control is NOT required AND PaaS monthly cost ≤ 1.10 × cheapest IaaS monthly cost.",
    rationale:
      "PaaS eliminates VM patching, OS upgrades, and load-balancer plumbing while staying within 10% of raw IaaS cost—ideal for small startup teams.",
  },
  {
    id: "SVC-4",
    category: "service",
    priority: 4,
    outcome: "IaaS",
    title: "IaaS beats PaaS by more than 10%",
    condition:
      "Default fallback when OS-level control is NOT required, SaaS is pricier, and the best IaaS plan (On-Demand, Reserved, or Mixed) saves more than 10% versus PaaS.",
    rationale:
      "At higher sustained or carefully mixed loads, Reserved/Mixed IaaS unlocks meaningful monthly savings (40% discount on committed base capacity) that justify managing VMs.",
  },
];

export const DEPLOYMENT_RULES = DECISION_RULES.filter(
  (r) => r.category === "deployment"
);

export const SERVICE_RULES = DECISION_RULES.filter(
  (r) => r.category === "service"
);
