---
title: "Benchmarking NanoInfer Against Hugging Face"
description: "At four concurrent requests, NanoInfer started replies sooner but finished some later. Here’s what the timing code reveals."
date: "2026-12-21"
readTime: "3 min read"
category: "LLM Inference"
---

At eight concurrent requests, [NanoInfer](/projects/nanoinfer) generated **117.6 tokens per second**, up from 85.2 on my serialized Hugging Face baseline. The result that taught me more came at four requests. The first token arrived much sooner, yet the slowest replies took longer to finish.

How can both be true? Imagine watching four chat windows. You can make all four start printing sooner by sharing the next decoding step among them. Each window still has to wait for subsequent steps, including any work the server does to admit new prompts.

## What I compared

Both paths use **SmolLM2-135M-Instruct**. In the baseline, a lock protects a call to Hugging Face Transformers’ `model.generate()`. Each request holds the lock through the end of generation. This is one way to serve Transformers, and the choice to serialize requests is mine.

NanoInfer makes that scheduling decision again at each step. It processes newly admitted prompts, then groups active decoders into a shared forward pass. A request can start while earlier replies are still streaming. I describe that mechanism in [What Continuous Batching Actually Solves](/notes/what-continuous-batching-solves).

## Three measurements, three questions

- **Throughput** divides the total generated tokens by elapsed time for the run. It tells me how much work the server completes across all clients.
- **Time to first token (TTFT)** tells me how long a client waits for the reply to begin.
- **End-to-end latency** includes the rest of generation. This matters when the client needs the entire result, such as a JSON object it can parse.

Here are the [recorded results](https://github.com/themdanas/mini-llm-inference-server/blob/main/benchmark/comparison_results.md). Both latency columns show the 99th percentile, in milliseconds.

| Clients | Server | Tokens/s | P99 TTFT | P99 total |
| ---: | --- | ---: | ---: | ---: |
| 1 | Baseline | 85.8 | 76.0 | 328.2 |
| 1 | NanoInfer | 81.4 | 59.3 | 319.8 |
| 4 | Baseline | 84.0 | 600.3 | 853.1 |
| 4 | NanoInfer | 90.3 | 251.4 | 1,203.8 |
| 8 | Baseline | 85.2 | 1,716.8 | 1,968.1 |
| 8 | NanoInfer | 117.6 | 342.3 | 1,422.5 |

With one client, the baseline produced about four more tokens per second. There was no second sequence to share a decode pass with. At four clients, NanoInfer cut P99 TTFT by **349 ms**, but P99 completion time rose by **351 ms**. At eight, both latency measures and aggregate throughput favored NanoInfer.

It’s tempting to subtract P99 TTFT from P99 total to estimate decoding time. Those percentiles can come from different requests. To measure the slowest decodes, I’d subtract the timestamps **within each request** and then calculate the percentile.

## Where the clocks start and stop

The [comparison script](https://github.com/themdanas/mini-llm-inference-server/blob/main/benchmark/compare_hf_vs_nanoinfer.py) uses different signals for the first token. NanoInfer’s HTTP client records the first server-sent data event. The baseline records the end of a separate prompt forward pass after waiting for the lock. It then calls `generate()` with the original inputs, repeating prompt work.

That extra pass counts toward the baseline’s total time. NanoInfer also pays HTTP and streaming costs that the in-process baseline avoids. The **38% throughput gain** describes these two paths at eight clients. The table alone can’t tell me how much came from batching, cache management or measurement overhead.

## The next experiment

I’d put both engines behind the same streaming endpoint, measure the first nonempty text delta on the client and remove the baseline’s extra forward pass. I’d replay the same prompts after warm-up, record actual output lengths and save per-request timestamps.

The script defaults to 12 requests per concurrency level. With that few observations, a single slow reply can dominate P99. I’d repeat each workload with a larger sample before using the tail numbers to set a latency target. The first workload I’d repeat is four clients, where the answer depends on whether the user needs the first word or the last.
