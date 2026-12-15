# Where emission goes

Pocket is a desktop app where every agent has its own cloud computer. Running it has two real
costs: the machines the agents live on, and the models they think with. In the current phase,
all miner emission on subnet 26 is allocated to those two parts.

| Part | Share |
| --- | --- |
| [Infrastructure](#infrastructure--60) | 60% |
| [API](#api--40) | 40% |

The Engine competition described in the rest of this repository is the next phase. Its start
block will be announced here before it opens.

## Infrastructure — 60%

### What it is

Every agent in Pocket works inside its own isolated computer: a sandbox with a file system, a
shell and a browser. It is created when the agent starts a task, it is the only place the
agent's code runs, and it is removed when the work is done.

Infrastructure is everything needed to provide those computers and keep them safe: the sandbox
hosts, the browser runtime, storage for the agent's workspace, and the service that schedules
and supervises them.

### Why it is the larger share

A computer costs money for as long as it exists, whether or not the agent is doing anything. A
task that waits on a page, a download or the user's approval still occupies a machine. Model
calls are paid only when they happen; machines are paid by the hour.

### What it has to guarantee

- One agent cannot see another agent's files, memory or network.
- The Engine never holds user credentials. They stay on the platform side and are used on the
  agent's behalf.
- Outbound network access goes through a gateway that enforces what the agent is allowed to
  reach.
- When a task ends, its computer and everything in it are gone.

### Where it is going

Bittensor has subnets that provide CPU machines and sandboxes. Pocket's runtime is being built
so that an agent's computer can come from one of them, once that machine can meet the
guarantees above.

## API — 40%

### What it is

Every step an agent takes is a model call: reading the request, choosing a tool, reading the
result, deciding what to do next, writing the answer. The API part covers that inference.

### How Pocket uses models

Pocket offers two tiers, a fast one for everyday steps and a careful one for hard ones. The
Engine decides which to ask and what to ask it; the platform routes the call, meters it and
enforces the budget. Usage is recorded per call.

### Where it is going

Bittensor has inference subnets that serve open models through OpenAI-compatible endpoints.
Pocket's model gateway already supports several providers per tier with automatic fallback, so
a tier can be served from a Bittensor inference subnet and fall back to another if it fails.
Models are moved over one at a time, after a side-by-side quality comparison on the same tasks.

## What comes next: the Engine competition

The part of Pocket that decides how an agent works is a replaceable program called the
**Harness**. Miners will compete to write the best one. The [rules](rules.md), the
[Harness contract](harness-contract.md) and the [practice tools](practice.md) in this repository
are published now so that you can prepare. The competition is not open yet.
