export const playbooks = [
  {
    title: "Architecture decision",
    area: "Design",
    intro: "Compare options before committing to a hard-to-reverse change.",
    fields: [
      [
        "Context",
        "What constraint forces a decision now? Name the owner and review date.",
      ],
      [
        "Alternatives",
        "Compare at least two designs on cost, latency, complexity and reversibility.",
      ],
      [
        "Decision",
        "Which option wins and what evidence would change your mind?",
      ],
      [
        "Consequences",
        "Document trade-offs, migration steps and the signal to revisit.",
      ],
    ],
  },
  {
    title: "API contract",
    area: "Design",
    intro: "Agree on behavior between producers and consumers.",
    fields: [
      [
        "Consumers",
        "Identify clients, permissions and compatibility requirements.",
      ],
      [
        "Happy path",
        "Write an example request, expected response and status code.",
      ],
      [
        "Failure modes",
        "Define validation errors, rate limits, retry safety and timeouts.",
      ],
      ["Evolution", "Specify contract tests and how old clients migrate."],
    ],
  },
  {
    title: "Release readiness",
    area: "Delivery",
    intro: "Make a go or hold decision before a production rollout.",
    fields: [
      [
        "Scope",
        "List changes, dependencies, release owner and customer impact.",
      ],
      [
        "Evidence",
        "Link passing checks, canary criteria and baseline metrics.",
      ],
      [
        "Rollback",
        "Who can stop the rollout? Record triggers and tested reversal steps.",
      ],
      ["Decision", "Record the call, approver, date and next checkpoint."],
    ],
  },
  {
    title: "Incident review",
    area: "Reliability",
    intro: "Turn a failed deployment into verifiable prevention work.",
    fields: [
      [
        "Impact",
        "Record the deployment ID, affected users, duration and severity.",
      ],
      ["Timeline", "List detection, mitigation and recovery times in UTC."],
      [
        "Contributing factors",
        "What conditions allowed the failure and delayed detection? Separate evidence from assumptions.",
      ],
      ["Follow-up", "Assign a guardrail, owner, deadline and replay test."],
    ],
  },
  {
    title: "Test strategy",
    area: "Quality",
    intro: "Prioritize coverage by user impact and likelihood.",
    fields: [
      [
        "Critical journeys",
        "What must always work? Rank consequences of failure.",
      ],
      [
        "Boundaries",
        "Name edge cases, data contracts and external dependencies.",
      ],
      ["Coverage", "Map each risk to unit, integration or end-to-end checks."],
      [
        "Exit criteria",
        "What evidence blocks release? Who investigates flaky checks?",
      ],
    ],
  },
  {
    title: "Service objectives",
    area: "Reliability",
    intro: "Set a measurable reliability target for a user journey.",
    fields: [
      ["Indicator", "Define good and eligible events, exclusions and source."],
      [
        "Target",
        "Specify the target percentage, measurement window and rationale.",
      ],
      ["Budget policy", "What burn rate triggers an alert or release freeze?"],
      ["Review", "Name the owner, dashboard and review cadence."],
    ],
  },
  {
    title: "Migration plan",
    area: "Delivery",
    intro: "Sequence a schema or infrastructure change safely.",
    fields: [
      [
        "Inventory",
        "Identify readers, writers, compatibility needs and volume.",
      ],
      ["Expand", "Plan backwards-compatible changes and a throttled backfill."],
      [
        "Verify",
        "Define reconciliation queries, cutover conditions and fallback.",
      ],
      [
        "Contract",
        "When can the old path be retired? Include backup retention.",
      ],
    ],
  },
  {
    title: "Design review",
    area: "Quality",
    intro: "Check the UI against the component library before handoff.",
    fields: [
      [
        "Components",
        "List library specs, target frameworks and missing variants.",
      ],
      [
        "States",
        "Describe loading, empty, offline, error and recovery states.",
      ],
      [
        "Accessibility",
        "Record keyboard order, focus, accessible names, contrast and zoom checks.",
      ],
      [
        "Acceptance",
        "Name supported viewports, reviewer and remaining issues.",
      ],
    ],
  },
];
