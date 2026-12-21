---
title: "Evaluating Multi-Turn AI Agents"
description: "How I test whether a support agent remembers the right order, calls the right tool and pauses when a refund needs approval."
date: "2026-12-21"
readTime: "3 min read"
category: "Agentic AI"
---

> **Customer:** Has my order arrived?
>
> **Agent:** Your order is currently delivered.
>
> **Customer:** Actually, I don’t need it anymore. Please give me a refund of $30 for it.

In the first turn of this [support agent](/projects/support-agent) test, the customer also provides an order ID. In the second, the only reference to the order is **“it.”**

A reply like “I’ve submitted your refund” sounds reasonable. I still need to know which order the agent selected, whether it called a tool and what that tool did. Each question needs its own check.

## Follow the state through the conversation

The [evaluation harness](https://github.com/themdanas/Customer-Support-Agent/blob/main/eval/run_evals.py) runs a sequence of turns against the same conversation. Here’s a condensed trace from the first scenario. I’ve shortened the synthetic order ID for readability.

| Observed field | First turn | Follow-up |
| --- | --- | --- |
| Intent | Order status | Refund request |
| Order | …1111 | …1111 |
| Tool | `check_order_status` | `initiate_refund` |
| Status | Resolved | Resolved |

The intent should change and the order should stay the same. A simple similarity score between two replies would miss that distinction.

I separate **context checks** from **decision checks**. Context checks look for the expected order ID, a retained image reference or an unnecessary request for an ID the customer already gave. Decision checks compare the action type, selected tool or conversation status with the expectation for that turn.

One turn can have several checks. A failed check fails the turn, and a failed turn fails the scenario. This keeps a broken final action visible even if the agent handled every earlier message correctly.

## Change the order of the evidence

Two scenarios exercise the same damage claim in different directions.

1. **Photo first.** The customer attaches a photo, then sends a bare order ID. The agent needs to connect that fragment to the earlier claim and keep the image available.
2. **Order first.** The customer supplies the order ID, then attaches the photo. The agent needs to keep the order reference while it processes the new evidence.

If only the first version fails, I’d inspect the saved image reference and the router’s handling of short follow-ups. If only the second fails, I’d check whether processing the attachment overwrote the verified order. The pair gives me a starting point for debugging.

## Sometimes the correct outcome is a pause

The $150 refund scenario is especially useful. The agent can select `initiate_refund` correctly and still fail if the workflow marks the conversation resolved. The [refund tool](https://github.com/themdanas/Customer-Support-Agent/blob/main/src/agent/tools/order_tools.py) limits automatic processing to $75 and 80% of the order value. Exceeding either limit requires review.

For that turn the trace shows `initiate_refund` followed by `pending_approval`. The legal-threat scenario also pauses, this time without a tool call. Checking only the final status would make those two paths look identical.

## What the live run established

On December 3, 2026, the Groq-backed run passed **6 of 6 scenarios across 11 turns**. The sixth scenario covered a shipping-address change on a pending order. The suite used synthetic orders and simulated transactions.

| Measure | Result |
| --- | ---: |
| Context checks passed | 100% |
| Decision and tool checks passed | 100% |
| Median turn time | 3.61 s |
| Mean turn time | 5.62 s |
| P95 turn time | 11.81 s |

With eleven turns, the harness’s rounded percentile index selects the slowest turn for P95. That was an order lookup. The node timings give another clue. Reasoning averaged 5.15 seconds, while retrieval averaged 43 milliseconds. I’d investigate model calls first and collect more runs before drawing conclusions about tail latency.

## One test I’d add next

Send the same refund request twice after a simulated connection drop. Then inspect the database for exactly one active refund against the intended order and verify the amount. A transcript can show two perfectly polite confirmations while hiding a duplicate write. Counting the records would catch it.

The [local setup guide](https://github.com/themdanas/Customer-Support-Agent#run-locally) covers the test database. Run the harness with `--mock` for a quick workflow check, then use the live provider for tool selection. The mock path skips some assertions, so I’d keep those scores separate.
