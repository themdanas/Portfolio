---
title: "AI Customer Support Agent"
slug: "support-agent"
---

## Try the deployed agent

[Open the customer dashboard](https://customer-support-agent-3a9h.onrender.com) and use the [sample account and order](https://github.com/themdanas/Customer-Support-Agent#try-the-live-demo). The demo uses synthetic orders and simulated transactions. Supervisor access requires a separate reviewer key.

Ask **“Where is my order?”** with the sample order ID, then ask **“Can I get a refund for it?”** without repeating the ID. Open **Execution trace** to see which steps ran and how long each took.

I built this interaction around two constraints. The agent needs to remember which order the customer means, and it needs to check the current order record before taking action.

## Architecture

The React dashboard sends messages and photos to a Dockerized FastAPI service. The API checks credentials, conversation ownership and uploads. LangGraph then runs a six-node workflow. PostgreSQL stores checkpoints, orders, refund records, review cases and redacted traces.

```mermaid
flowchart TD
  UI["Customer dashboard"] --> API["FastAPI · /api/v1/chat"]
  API --> R["Router"]
  R --> D["Retrieval"]
  D --> L["Reasoner · Groq"]
  L -->|Tool call| A["Action"]
  L -->|Escalate| H["Human approval"]
  A -->|Review| H
  S["Supervisor"] -->|Resolve case| H
  L -->|Answer| B["Response builder"]
  A -->|Result| B
  H -->|Resume| B
  B --> O["Reply and trace"]
```

[API routes](https://github.com/themdanas/Customer-Support-Agent/blob/main/src/api.py) · [LangGraph workflow](https://github.com/themdanas/Customer-Support-Agent/blob/main/src/agent/graph.py) · [Database schema](https://github.com/themdanas/Customer-Support-Agent/blob/main/docker/init.sql)

### Remembering an order across turns

The router identifies the customer's intent. Retrieval uses the verified order reference from the conversation, refreshes the order from PostgreSQL and checks prior contacts. It also searches an index of Markdown policies. The reasoner uses that context to choose a direct answer, a tool call or escalation.

Keeping a reference to the order lets the agent understand “it” in a follow-up. Refreshing the record means a shipment or refund recorded between messages can change the answer.

### Enforcing refund limits

I put the refund rules in the [Python order tool](https://github.com/themdanas/Customer-Support-Agent/blob/main/src/agent/tools/order_tools.py). Automatic processing requires **both** an amount of at most $75 and a refund of at most 80% of the order total.

| Order total | Refund request | Policy outcome |
| --- | --- | --- |
| $100 | $75 | Eligible for automatic processing |
| $80 | $70 | Review required, above 80% |
| $200 | $90 | Review required, above $75 |

The tool locks the order row before checking for an existing refund and inserting a new record. This keeps two simultaneous requests from both passing the duplicate check. An eligible refund is recorded as `processed`. A refund requiring review starts as `requested`.

### Handling photos and supervisor review

Customers can send a damage photo before or after the order ID. The API validates JPEG, PNG and WebP uploads. A vision tool inspects the evidence. Late claims and photos the tool cannot verify go to review.

When a case needs a person, LangGraph pauses and the system saves the case in PostgreSQL. A supervisor approves or rejects the linked action from a separate queue. The customer sees the recorded decision in the original thread, even if the supervisor responds later.

## Live evaluation

On December 3, 2026, I ran the [evaluation harness](https://github.com/themdanas/Customer-Support-Agent/blob/main/eval/run_evals.py) against Groq. **All six scenarios passed across 11 turns.** The suite tested a follow-up refund, both orderings of a photo and order ID, a $150 refund escalation, a pending-order address change and a legal threat.

| Measure | Recorded result |
| --- | ---: |
| Context retention checks | 100% |
| Decision accuracy | 100% |
| Median turn latency | 3.61 s |
| Mean turn latency | 5.62 s |
| P95 turn latency | 11.81 s |

The trace made the largest delay visible. The reasoner averaged **5.15 seconds** per turn, while retrieval averaged **43 milliseconds**. I would start latency work by examining the model calls.

These results cover a small regression suite with synthetic orders. Eleven turns give limited evidence about tail latency, and the pass rate applies only to the scenarios above.

### Reproduce the evaluation

Follow the [local setup](https://github.com/themdanas/Customer-Support-Agent#run-locally) and initialize a PostgreSQL test database. The first command uses a mock model. The second uses Groq and requires a configured `GROQ_API_KEY`.

```sh
python eval/run_evals.py --mock
python eval/run_evals.py --delay 1.0
```
