import { BookOpen, Handshake, type LucideIcon, NotebookPen, Plus, Scale, Target } from "lucide-react";

/** Starting points offered when creating a docs page. */
export interface DocTemplate {
  id: string;
  name: string;
  hint: string;
  icon: LucideIcon;
  title: string;
  body: string;
}

const TABLE_ACTIONS = `| Task | Owner | Due |
| --- | --- | --- |
|  |  |  |
|  |  |  |`;

export const DOC_TEMPLATES: DocTemplate[] = [
  { id: "blank", name: "Blank page", hint: "Start from nothing", icon: Plus, title: "", body: "" },
  {
    id: "howto",
    name: "How-to guide",
    hint: "Steps anyone on the team can follow",
    icon: BookOpen,
    title: "How to ",
    body: `> [!INFO]
> Who this is for, and when to use it.

## Before you start

- [ ] Access you need
- [ ] Things to have ready

## Steps

1. First step
2. Second step
3. Third step

## If something goes wrong

What usually breaks, and who to ask.`,
  },
  {
    id: "meeting",
    name: "Meeting notes",
    hint: "Agenda, decisions and actions",
    icon: NotebookPen,
    title: "Meeting notes: ",
    body: `**Date:**

**People:**

## Agenda

- 

## Decisions

> [!SUCCESS]
> What was agreed.

## Action items

- [ ] `,
  },
  {
    id: "plan",
    name: "Project plan",
    hint: "Goal, scope and timeline",
    icon: Target,
    title: "Project plan: ",
    body: `> [!INFO]
> The goal in one sentence.

## In scope

- 

## Out of scope

- 

## Timeline

| Milestone | Owner | Date | Status |
| --- | --- | --- | --- |
|  |  |  |  |
|  |  |  |  |

## Risks

> [!WARNING]
> What could delay this, and the plan for it.`,
  },
  {
    id: "handover",
    name: "Client handover",
    hint: "What was delivered and how to run it",
    icon: Handshake,
    title: "Handover: ",
    body: `## What we delivered

- 

## Links

| What | Link | Who has access |
| --- | --- | --- |
| Live site |  |  |
| Admin panel |  |  |

> [!ERROR]
> Never write passwords here. Say where they are kept instead.

## How to do common tasks

1. 

## Support

Who to contact, and what is covered.`,
  },
  {
    id: "decision",
    name: "Decision",
    hint: "Options, and why one was picked",
    icon: Scale,
    title: "Decision: ",
    body: `> [!NOTE]
> Status: open

## Why this needs deciding

## Options

| Option | Good | Bad |
| --- | --- | --- |
|  |  |  |
|  |  |  |

## Decision

## Next steps

${TABLE_ACTIONS}`,
  },
];
