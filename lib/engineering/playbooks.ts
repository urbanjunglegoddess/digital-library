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

playbooks.push({
  title: "Root cause investigation",
  area: "Support",
  intro: "Turn a reported failure into a repeatable regression test.",
  fields: [
    [
      "Symptom and scope",
      "What failed, in which build and for whom? Remove identifying details.",
    ],
    [
      "Reproduction",
      "List inputs, environment and steps. Contrast expected and observed behavior.",
    ],
    [
      "Hypotheses",
      "Order plausible causes. What observation would rule each one out?",
    ],
    [
      "Evidence",
      "Link a sanitized trace, failing test or minimal reproduction.",
    ],
    [
      "Correction",
      "Describe the smallest fix, side effects and rollback trigger.",
    ],
    [
      "Regression test",
      "Link the failing run before the fix and the passing run after it.",
    ],
    [
      "Unresolved assumptions",
      "Record outstanding risks, next investigation and owner.",
    ],
  ],
});
const lifecycle = [
  [
    "Project orientation",
    "Which commitments, repositories and decision records define this project?",
    "Agree on a review cadence and record who can accept changes.",
  ],
  [
    "Discovery",
    "Which client problem did you observe directly? How often does it occur?",
    "Design the cheapest test that could disprove the need.",
  ],
  [
    "Delivery strategy",
    "What are the budget, team and deadline constraints?",
    "Choose a first release, exclusions and funding decision.",
  ],
  [
    "Product requirements",
    "Which user journey and acceptance examples have been approved?",
    "Write a testable edge case and settle conflicting requirements.",
  ],
  [
    "Experience design",
    "Where do users hesitate or lose keyboard focus?",
    "Prototype the loading, empty, invalid and success states.",
  ],
  [
    "System architecture",
    "Which boundaries own data and which dependencies can fail?",
    "Record the trade-off, failure behavior and reversal cost.",
  ],
  [
    "Development workflow",
    "How do contributors reproduce the build and review changes?",
    "Split the next feature into independently testable increments.",
  ],
  [
    "Quality and security",
    "Which critical paths have automated and manual verification?",
    "Assign residual risks, test missing permissions and define a release gate.",
  ],
  [
    "Launch planning",
    "Which version, environment and rollback procedure were rehearsed?",
    "Schedule a staged release and choose a measurable stop condition.",
  ],
  [
    "Operations and support",
    "Which alerts require action and who is on call?",
    "Rehearse restoration and schedule a maintenance window.",
  ],
  [
    "Measurement",
    "What baseline and consented data support the outcome?",
    "Choose one metric, a guardrail and an evaluation date.",
  ],
  [
    "Iteration",
    "What did support tickets and usage reveal after launch?",
    "Rank fixes by user impact and specify a regression check.",
  ],
  [
    "Scaling",
    "What saturates first at measured peak load?",
    "Set a capacity trigger and test a reversible scaling change.",
  ],
  [
    "Governance",
    "Who can access sensitive records and how long are they kept?",
    "Schedule a permissions review and flag decisions for legal review.",
  ],
  [
    "Migration and retirement",
    "Which clients and integrations still use the old system?",
    "Plan migration validation, fallback, notices and verified deletion.",
  ],
];
playbooks.push(
  ...lifecycle.map(([title, now, next], index) => ({
    title,
    area: "Lifecycle · " + (index + 1) + " / 15",
    intro: now,
    fields: [
      ["Current evidence", now],
      ["Next decision", next],
      ["Owner", "Who is accountable for this decision?"],
      ["Review date", "When will evidence be checked again? Use YYYY-MM-DD."],
    ],
  })),
);

const troubleshooting = [
  [
    "ZIP export or build fails",
    "A missing dependency, unsupported target or stale installation can break the build.",
    "Record the selected target, Node version and first failing file. Identify reference-only components in Build Hub.",
    "Use a supported target or replace the missing component. Run npm ci in a fresh extraction outside the repository.",
    "Build again from a second extraction and confirm there are no imports back into Digital Library.",
  ],
  [
    "Sign-in or recovery link fails",
    "An expired code, unexpected redirect or missing browser session can interrupt sign-in.",
    "Record the callback path and HTTP status. Omit query parameters, codes and account details.",
    "Review the allowed callback origin. Request a fresh link and open it in the originating browser.",
    "Try a new account session and confirm a previously used link cannot be reused.",
  ],
  [
    "Form loses keyboard focus",
    "Focus can move to the document body when a form replaces a control or reports an error.",
    "Submit the intake form with the keyboard. Record the focused element after an invalid request and a simulated outage.",
    "Keep the entered values. Focus the mounted error summary on failure and the confirmation heading on success.",
    "Repeat the failure and successful retry on mobile and desktop. Check the alert is announced once.",
  ],
  [
    "Client request cannot be saved",
    "A read-only or ephemeral deployment may refuse or lose intake submissions.",
    "Check server response status, free space and private volume permissions without copying form contents.",
    "Assign the runtime a writable persistent directory outside the public web root. Confirm backup and retention ownership.",
    "Submit one synthetic request. Confirm one private record after restart and no new file for a rejected request.",
  ],
];
playbooks.push(
  ...troubleshooting.map(([title, intro, diagnosis, fix, verify]) => ({
    title,
    area: "Troubleshooting",
    intro,
    fields: [
      ["Symptom", intro],
      ["Evidence", diagnosis],
      ["Cause and correction", fix],
      ["Regression check", verify],
    ],
  })),
);
